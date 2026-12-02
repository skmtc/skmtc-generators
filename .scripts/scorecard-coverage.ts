/**
 * The coverage stage of the scorecard: how much of a document a generator
 * really renders.
 *
 * The fixture `test-support/coverage.openapi.json` has each schema form as a
 * named component, and a few operations. A subject is one component for a
 * model generator, and one operation for an operation generator. Each
 * subject gets a document of its own, so a fault names its subject.
 *
 * A model generator with `fallbacks` (`scorecard-setups.ts`) also gets a
 * count: how often the types it writes when it gives up on a schema are in
 * its output.
 *
 * The functions here are pure. `scorecard.ts` runs the generators.
 */

const SCHEMAS = '#/components/schemas/'

const METHODS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace']

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const toRecord = (value: unknown): Record<string, unknown> => (isRecord(value) ? value : {})

/** The schemas of a document, by name. */
const toSchemas = (document: unknown): Record<string, unknown> =>
  toRecord(toRecord(toRecord(document).components).schemas)

/** The names of the components a value refers to: by `$ref`, or by the mapping of a discriminator. */
const toReferences = (value: unknown): string[] => {
  if (typeof value === 'string') {
    return value.startsWith(SCHEMAS) ? [value.slice(SCHEMAS.length)] : []
  }

  return Array.isArray(value)
    ? value.flatMap(toReferences)
    : Object.values(toRecord(value)).flatMap(toReferences)
}

type ClosureArgs = {
  schemas: Record<string, unknown>
  names: string[]
  seen?: string[]
}

/** The components and each component they refer to, however far. A cycle ends where it began. */
export const toClosure = ({ schemas, names, seen = [] }: ClosureArgs): string[] =>
  names.reduce(
    (found, name) =>
      found.includes(name)
        ? found
        : toClosure({ schemas, names: toReferences(schemas[name]), seen: [...found, name] }),
    seen
  )

export type Subject = {
  /** The name of the component, or the method and the path of the operation. */
  name: string
  /** The fixture with only this subject. */
  document: unknown
}

type ComponentDocumentArgs = {
  document: unknown
  component: string
}

/** The document with one component, the components it refers to, and no operation. */
export const toComponentDocument = ({ document, component }: ComponentDocumentArgs): unknown => {
  const schemas = toSchemas(document)
  const kept = toClosure({ schemas, names: [component] })

  return {
    ...toRecord(document),
    tags: [],
    paths: {},
    components: { schemas: Object.fromEntries(kept.map(name => [name, schemas[name]])) }
  }
}

type OperationDocumentArgs = {
  document: unknown
  path: string
  method: string
}

/**
 * The document with one operation and each component: a generator that
 * inserts models writes only those the operation uses. The path keeps what
 * it declares for each of its operations (`parameters`, `servers`,
 * `summary`), and loses only its other methods.
 */
export const toOperationDocument = ({ document, path, method }: OperationDocumentArgs): unknown => {
  const item = toRecord(toRecord(toRecord(document).paths)[path])

  return {
    ...toRecord(document),
    paths: {
      [path]: Object.fromEntries(Object.entries(item).filter(([key]) => key === method || !METHODS.includes(key)))
    }
  }
}

/** What an entry gives as its `type` when its subjects are the schemas of a document. */
export const MODEL = 'model'

/** What an entry gives as its `type` when its subjects are the operations of a document. */
export const OPERATION = 'oasOperation'

/**
 * Whether the fixture has subjects for a type of entry. It has none for a
 * `webhook` entry, so the stage does not run for one: each operation would
 * show as skipped.
 */
export const hasSubjects = (type: string): boolean => type === MODEL || type === OPERATION

type SubjectsArgs = {
  document: unknown
  /** The `type` of the generator's entry. */
  type: string
}

const toComponentSubjects = (document: unknown): Subject[] =>
  Object.keys(toSchemas(document)).map(component => ({
    name: component,
    document: toComponentDocument({ document, component })
  }))

const toOperationSubjects = (document: unknown): Subject[] =>
  Object.entries(toRecord(toRecord(document).paths)).flatMap(([path, item]) =>
    Object.keys(toRecord(item))
      .filter(method => METHODS.includes(method))
      .map(method => ({
        name: `${method.toUpperCase()} ${path}`,
        document: toOperationDocument({ document, path, method })
      }))
  )

/**
 * The subjects of a document for a generator: each component for a model
 * generator, and each operation for an operation generator. An entry of
 * another type (`webhook`) has none.
 */
export const toSubjects = ({ document, type }: SubjectsArgs): Subject[] => {
  if (type === MODEL) {
    return toComponentSubjects(document)
  }

  return type === OPERATION ? toOperationSubjects(document) : []
}

/** A name with only its letters and digits, in lower case: `Int32Integer` and `int_32_integer` are then one name. */
export const toPlainName = (name: string): string => name.replace(/[^a-zA-Z0-9]/g, '').toLowerCase()

type SubjectFilesArgs = {
  component: string
  /** The paths of the artifacts of a run. */
  paths: string[]
}

/** The files of a component: those whose name starts with the name of the component, in any case and with any separator. */
export const toComponentFiles = ({ component, paths }: SubjectFilesArgs): string[] =>
  paths.filter(path => toPlainName(path.slice(path.lastIndexOf('/') + 1)).startsWith(toPlainName(component)))

/** A line that is an import or a comment: a fallback type there is not a type the generator gave to a schema. */
const NOT_CODE = /^\s*(import\b|from\b|\/\/|\/\*|\*|#)/

/** What a generator writes when it gives up on a schema, and how to find it in the output. */
export type Fallbacks = {
  /** The fallback types of the language, and those of the library. */
  types: RegExp[]
  /**
   * What holds a value and not a type: a string, a docstring. It is removed
   * before the types are counted, so the value `'an unknown error'` of an
   * enum is not a fallback.
   */
  values: RegExp[]
}

type CountArgs = {
  text: string
  fallbacks: Fallbacks
}

/**
 * A comment at the end of a line of code: `// …` or `# …` after a space.
 * The values are removed first, so a `//` or a `#` in a string is gone.
 */
const TRAILING_COMMENT = /\s(?:\/\/|#).*$/

const toGlobal = ({ source, flags }: RegExp): RegExp => new RegExp(source, flags.includes('g') ? flags : `${flags}g`)

/** How often a fallback type is in the code of a text. Values, lines of imports, and comments do not count. */
export const countFallbacks = ({ text, fallbacks }: CountArgs): number => {
  const types = fallbacks.types.map(toGlobal)
  const code = fallbacks.values
    .map(toGlobal)
    .reduce((rest, value) => rest.replace(value, ''), text)
    .split('\n')
    .filter(line => !NOT_CODE.test(line))
    .map(line => line.replace(TRAILING_COMMENT, ''))
    .join('\n')

  return types.reduce((sum, type) => sum + (code.match(type)?.length ?? 0), 0)
}

/** The fallback types in the output of each document, by the path of the document. */
export type FallbackTypes = Record<string, number>

/** The output of one document. */
export type DocumentOutput = {
  /** The path of the document in the documents folder. */
  path: string
  artifacts: Record<string, string>
}

type FallbackTypesArgs = {
  runs: DocumentOutput[]
  fallbacks: Fallbacks
}

/**
 * The fallback types in the output of each document. The count is a plain
 * number for each document, and not a share of the lines of all of them: a
 * blank line or a comment more in the output changes nothing, and a
 * document is compared only with itself.
 */
export const toFallbackTypes = ({ runs, fallbacks }: FallbackTypesArgs): FallbackTypes =>
  Object.fromEntries(
    runs.map(({ path, artifacts }) => [
      path,
      Object.values(artifacts).reduce((sum, text) => sum + countFallbacks({ text, fallbacks }), 0)
    ])
  )

/** What one subject of the fixture came to. */
export type Outcome =
  | { name: string; state: 'rendered' | 'fallback' | 'skipped' }
  | { name: string; state: 'failed'; buckets: string[] }

type OutcomeArgs = {
  name: string
  /** The files of a run that completed. */
  artifacts: Record<string, string> | undefined
  /** The buckets of a run that failed. */
  buckets: string[]
  /** For a model generator. `undefined`: an operation generator, whose files are not read. */
  fallbacks: Fallbacks | undefined
}

/** The bucket of a run that completed with no file for its subject. */
export const NO_FILE = 'the run completed with no file for the subject'

const NO_FALLBACKS: Fallbacks = { types: [], values: [] }

/**
 * What the run of one subject came to: `failed` with the buckets of the run,
 * `fallback` when the files of the component have a fallback type, and else
 * `rendered`.
 *
 * A model generator takes every component, so a run with no file for the
 * component is `failed`. An operation generator can leave an operation out,
 * as a form generator leaves out a `GET`: its run with no file at all is
 * `skipped`.
 */
export const toOutcome = ({ name, artifacts, buckets, fallbacks }: OutcomeArgs): Outcome => {
  if (artifacts === undefined) {
    return { name, state: 'failed', buckets }
  }

  const paths = Object.keys(artifacts)
  const files = fallbacks === undefined ? paths : toComponentFiles({ component: name, paths })

  if (files.length === 0) {
    return fallbacks === undefined ? { name, state: 'skipped' } : { name, state: 'failed', buckets: [NO_FILE] }
  }

  const matches = files.reduce(
    (sum, path) => sum + countFallbacks({ text: artifacts[path], fallbacks: fallbacks ?? NO_FALLBACKS }),
    0
  )

  return { name, state: matches > 0 ? 'fallback' : 'rendered' }
}

export type CoverageRecord = {
  /** The subjects of the fixture that the generator takes: components for a model generator, and operations for any other. */
  subjects: number
  /** The operations that an operation generator does not take: their run wrote no file. */
  skipped: string[]
  /** The subjects with code that has no fallback type. */
  rendered: number
  /** The components whose code has a fallback type. */
  fallback: string[]
  /** The subjects whose run failed, each with the buckets of its run. */
  failed: Record<string, string[]>
  /**
   * The buckets of the run over the whole fixture. A fault that needs two
   * components together, such as a clash of two names, is only here: the
   * run of each subject has one component and those it refers to.
   */
  fixture: string[]
  /** The buckets of the compile of the fixture's output. `null`: no checker, or the compile stage did not run. */
  compile: string[] | null
  /** For each document of the compile stage. `null`: no model generator, or no checker. */
  fallbackTypes: FallbackTypes | null
}

type CoverageArgs = {
  outcomes: Outcome[]
  fixture: string[]
  compile: string[] | null
  fallbackTypes: FallbackTypes | null
}

export const toCoverageRecord = ({ outcomes, fixture, compile, fallbackTypes }: CoverageArgs): CoverageRecord => ({
  subjects: outcomes.filter(({ state }) => state !== 'skipped').length,
  skipped: outcomes.filter(({ state }) => state === 'skipped').map(({ name }) => name),
  rendered: outcomes.filter(({ state }) => state === 'rendered').length,
  fallback: outcomes.filter(({ state }) => state === 'fallback').map(({ name }) => name),
  failed: Object.fromEntries(
    outcomes.flatMap(outcome => (outcome.state === 'failed' ? [[outcome.name, outcome.buckets]] : []))
  ),
  fixture,
  compile,
  fallbackTypes
})

type FallbackTypesRegressionsArgs = {
  folder: string
  then: FallbackTypes | null
  now: FallbackTypes | null
}

/**
 * Each document with more fallback types than the record has for it. A
 * document that only one of the two has is not compared: the documents of
 * the compile stage are the first runs that completed, so a run that is
 * fixed or that breaks changes which documents they are.
 */
const toFallbackTypesRegressions = ({ folder, then, now }: FallbackTypesRegressionsArgs): string[] =>
  Object.entries(now ?? {})
    .filter(([path, count]) => count > (then?.[path] ?? Infinity))
    .map(([path, count]) => `${folder}: ${count} fallback types in ${path}, and the record has ${then?.[path]}`)

type FailedRegressionsArgs = {
  folder: string
  then: Record<string, string[]>
  now: Record<string, string[]>
}

/** A subject that is new as failed, and a subject that failed before and now has a bucket that the record does not have. */
const toFailedRegressions = ({ folder, then, now }: FailedRegressionsArgs): string[] =>
  Object.entries(now).flatMap(([name, buckets]) => {
    const before = then[name]

    return before === undefined
      ? [`${folder}: new as failed in coverage: ${name}: ${buckets.join('; ')}`]
      : buckets
          .filter(bucket => !before.includes(bucket))
          .map(bucket => `${folder}: new for ${name}, which failed before, in coverage: ${bucket}`)
  })

type CoverageRegressionsArgs = {
  folder: string
  then: CoverageRecord
  now: CoverageRecord
}

/**
 * What is worse than the record: fewer subjects rendered, a subject that is
 * new as a fallback, as failed or as skipped, a new bucket for a subject
 * that failed before, a new bucket in the run or in the compile of the
 * whole fixture, and a document with more fallback types.
 */
export const toCoverageRegressions = ({ folder, then, now }: CoverageRegressionsArgs): string[] => [
  ...(now.rendered < then.rendered
    ? [`${folder}: coverage rendered ${now.rendered} of ${now.subjects}, and the record has ${then.rendered}`]
    : []),
  ...now.fallback
    .filter(name => !then.fallback.includes(name))
    .map(name => `${folder}: new as a fallback in coverage: ${name}`),
  ...toFailedRegressions({ folder, then: then.failed, now: now.failed }),
  ...now.skipped
    .filter(name => !then.skipped.includes(name))
    .map(name => `${folder}: new as skipped in coverage: ${name}`),
  ...now.fixture
    .filter(bucket => !then.fixture.includes(bucket))
    .map(bucket => `${folder}: new in the run of the whole fixture: ${bucket}`),
  ...(now.compile ?? [])
    .filter(bucket => then.compile !== null && !then.compile.includes(bucket))
    .map(bucket => `${folder}: new in the compile of the fixture: ${bucket}`),
  ...toFallbackTypesRegressions({ folder, then: then.fallbackTypes, now: now.fallbackTypes })
]

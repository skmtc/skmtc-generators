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

/** The document with one operation and each component: a generator that inserts models writes only those the operation uses. */
export const toOperationDocument = ({ document, path, method }: OperationDocumentArgs): unknown => ({
  ...toRecord(document),
  paths: { [path]: { [method]: toRecord(toRecord(toRecord(document).paths)[path])[method] } }
})

/** What an entry gives as its `type` when its subjects are the schemas of a document. */
export const MODEL = 'model'

type SubjectsArgs = {
  document: unknown
  /** The `type` of the generator's entry. */
  type: string
}

/** The subjects of a document for a generator: each component for a model generator, and each operation for any other. */
export const toSubjects = ({ document, type }: SubjectsArgs): Subject[] =>
  type === MODEL
    ? Object.keys(toSchemas(document)).map(component => ({
        name: component,
        document: toComponentDocument({ document, component })
      }))
    : Object.entries(toRecord(toRecord(document).paths)).flatMap(([path, item]) =>
        Object.keys(toRecord(item))
          .filter(method => METHODS.includes(method))
          .map(method => ({
            name: `${method.toUpperCase()} ${path}`,
            document: toOperationDocument({ document, path, method })
          }))
      )

/** A name with only its letters and digits, in lower case: `Int32Integer` and `int_32_integer` are then one name. */
const toPlainName = (name: string): string => name.replace(/[^a-zA-Z0-9]/g, '').toLowerCase()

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

type CountArgs = {
  text: string
  fallbacks: RegExp[]
}

/** How often a fallback type is in the code of a text. Lines of imports and of comments do not count. */
export const countFallbacks = ({ text, fallbacks }: CountArgs): number =>
  text
    .split('\n')
    .filter(line => !NOT_CODE.test(line))
    .flatMap(line => fallbacks.map(fallback => line.match(new RegExp(fallback.source, 'g'))?.length ?? 0))
    .reduce((sum, count) => sum + count, 0)

export type Density = {
  /** The fallback types in the output. */
  matches: number
  /** The lines of the output. */
  lines: number
  /** `matches` for each 1,000 `lines`, to two decimal places. */
  perThousand: number
}

type DensityArgs = {
  /** The artifacts of each run. */
  runs: Record<string, string>[]
  fallbacks: RegExp[]
}

/** The fallback types in the output of some runs, against the lines of that output. */
export const toDensity = ({ runs, fallbacks }: DensityArgs): Density => {
  const texts = runs.flatMap(artifacts => Object.values(artifacts))
  const matches = texts.reduce((sum, text) => sum + countFallbacks({ text, fallbacks }), 0)
  const lines = texts.reduce((sum, text) => sum + text.split('\n').length, 0)

  return { matches, lines, perThousand: lines === 0 ? 0 : Math.round((matches * 100_000) / lines) / 100 }
}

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
  /** `undefined`: the generator is not a model generator with fallback types, so no file is read. */
  fallbacks: RegExp[] | undefined
}

/** The bucket of a run that wrote files, and none for its subject. */
export const NO_FILE = 'the run completed with no file for the subject'

/**
 * What the run of one subject came to: `failed` with the buckets of the run,
 * `skipped` when the run wrote no file at all (the generator does not take
 * the subject, as a form generator does not take a `GET`), `fallback` when
 * the files of the component have a fallback type, and else `rendered`.
 */
export const toOutcome = ({ name, artifacts, buckets, fallbacks }: OutcomeArgs): Outcome => {
  if (artifacts === undefined) {
    return { name, state: 'failed', buckets }
  }

  const paths = Object.keys(artifacts)

  if (paths.length === 0) {
    return { name, state: 'skipped' }
  }

  const files = fallbacks === undefined ? paths : toComponentFiles({ component: name, paths })

  if (files.length === 0) {
    return { name, state: 'failed', buckets: [NO_FILE] }
  }

  const matches = files.reduce(
    (sum, path) => sum + countFallbacks({ text: artifacts[path], fallbacks: fallbacks ?? [] }),
    0
  )

  return { name, state: matches > 0 ? 'fallback' : 'rendered' }
}

export type CoverageRecord = {
  /** The subjects of the fixture that the generator takes: components for a model generator, and operations for any other. */
  subjects: number
  /** The subjects that the generator does not take: their run wrote no file. */
  skipped: number
  /** The subjects with code that has no fallback type. */
  rendered: number
  /** The components whose code has a fallback type. */
  fallback: string[]
  /** The subjects whose run failed, each with the buckets of its run. */
  failed: Record<string, string[]>
  /** The buckets of the compile of the fixture's output. `null`: no checker, or the compile stage did not run. */
  compile: string[] | null
  /** Over the documents of the compile stage. `null`: the generator has no fallback types. */
  density: Density | null
}

type CoverageArgs = {
  outcomes: Outcome[]
  compile: string[] | null
  density: Density | null
}

export const toCoverageRecord = ({ outcomes, compile, density }: CoverageArgs): CoverageRecord => ({
  subjects: outcomes.filter(({ state }) => state !== 'skipped').length,
  skipped: outcomes.filter(({ state }) => state === 'skipped').length,
  rendered: outcomes.filter(({ state }) => state === 'rendered').length,
  fallback: outcomes.filter(({ state }) => state === 'fallback').map(({ name }) => name),
  failed: Object.fromEntries(
    outcomes.flatMap(outcome => (outcome.state === 'failed' ? [[outcome.name, outcome.buckets]] : []))
  ),
  compile,
  density
})

type CoverageRegressionsArgs = {
  folder: string
  then: CoverageRecord
  now: CoverageRecord
}

/**
 * What is worse than the record: fewer subjects rendered, a subject that is
 * new as a fallback or as failed, a new bucket in the compile of the fixture,
 * and more fallback types for each 1,000 lines.
 */
export const toCoverageRegressions = ({ folder, then, now }: CoverageRegressionsArgs): string[] => [
  ...(now.rendered < then.rendered
    ? [`${folder}: coverage rendered ${now.rendered} of ${now.subjects}, and the record has ${then.rendered}`]
    : []),
  ...now.fallback
    .filter(name => !then.fallback.includes(name))
    .map(name => `${folder}: new as a fallback in coverage: ${name}`),
  ...Object.entries(now.failed)
    .filter(([name]) => !(name in then.failed))
    .map(([name, buckets]) => `${folder}: new as failed in coverage: ${name}: ${buckets.join('; ')}`),
  ...(now.compile ?? [])
    .filter(bucket => then.compile !== null && !then.compile.includes(bucket))
    .map(bucket => `${folder}: new in the compile of the fixture: ${bucket}`),
  ...(now.density !== null && then.density !== null && now.density.perThousand > then.density.perThousand
    ? [
        `${folder}: ${now.density.perThousand} fallback types for each 1,000 lines, and the record has ${then.density.perThousand}`
      ]
    : [])
]

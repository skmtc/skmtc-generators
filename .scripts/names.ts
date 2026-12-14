/**
 * The table of generator by pattern: what each stock generator writes for each
 * pattern of Cake Shop Names.
 *
 * Cake Shop Names (`@skmtc/cake-shop`) is a valid document with the patterns
 * that are hard to render, such as a property with the key `class`. Core
 * parses each pattern with no issue. A model pattern is a subject for a model
 * generator, and an operation pattern is a subject for an operation generator.
 * Each subject gets a document with only the schemas of its pattern, so a fault
 * names its pattern.
 *
 * `deno task names` prints the page. `--update` writes the record
 * (`names.json`) and the page (`NAMES.md`). `--check` fails when one of them
 * is not what the generators write now. The run needs no tool and no
 * document from outside the repository, so CI runs `--check`.
 *
 * `--compile` also compiles the output of each pattern with the checker of the
 * language, and writes `names-compile.json`. It needs the tools of the
 * compile stage of the scorecard. `--generators a,b` compiles only those.
 */
import names31 from '@skmtc/cake-shop/names/3.1' with { type: 'json' }
import { type Pattern, patterns } from '@skmtc/cake-shop/names/patterns'
import {
  type CaseSubject,
  type GeneratorCases,
  type Kind,
  readPin,
  readText,
  scoreGenerator,
  toGeneratorSection,
  toRecordText,
  toRunner
} from './edge-cases.ts'
import { toOperationDocument } from './scorecard-coverage.ts'
import { listGenerators, toCompileBuckets } from './scorecard.ts'

const ROOT = new URL('../', import.meta.url)
const RECORD_FILE = new URL('./names.json', import.meta.url)
const COMPILE_FILE = new URL('./names-compile.json', import.meta.url)
const PAGE_FILE = new URL('NAMES.md', ROOT)

/** The list of the patterns, with what each has and why it needs care. */
const PATTERNS = 'https://github.com/skmtc/skmtc/blob/main/deno/cake-shop/names/patterns.ts'
const README = 'https://github.com/skmtc/skmtc/blob/main/deno/cake-shop/names/README.md'

/** The OpenAPI version of the document that the subjects are from. */
const VERSION = '3.1'

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const toRecord = (value: unknown): Record<string, unknown> => (isRecord(value) ? value : {})

type PatternDocumentArgs = {
  /** Cake Shop Names. */
  document: unknown
  pattern: Pattern
}

/** The component schemas of Names that a pattern declares. */
const toPatternSchemas = ({ document, pattern }: PatternDocumentArgs): Record<string, unknown> => {
  const schemas = toRecord(toRecord(toRecord(document).components).schemas)

  return Object.fromEntries(Object.keys(pattern.schemas ?? {}).map(name => [name, schemas[name]]))
}

/**
 * Names with only one pattern. A model pattern keeps its schemas and no path. An
 * operation pattern keeps its path and method, its schemas, and the components
 * that are no schema. The schemas of another pattern are not there: a model
 * with the name `Error` must not fail the run of another pattern.
 */
export const toPatternDocument = ({ document, pattern }: PatternDocumentArgs): unknown => {
  const schemas = toPatternSchemas({ document, pattern })

  if (pattern.kind === 'model') {
    return { ...toRecord(document), tags: [], paths: {}, components: { schemas } }
  }

  const base = toRecord(toOperationDocument({ document, path: pattern.path, method: pattern.method }))

  return { ...base, components: { ...toRecord(base.components), schemas } }
}

/** One subject for each pattern. */
export const toPatternSubjects = (document: unknown, list: Pattern[]): CaseSubject[] =>
  list.map(pattern => ({
    id: pattern.id,
    version: VERSION,
    kind: pattern.kind,
    name: pattern.kind === 'model' ? pattern.subject : `${pattern.method.toUpperCase()} ${pattern.path}`,
    document: toPatternDocument({ document, pattern })
  }))

export type RecordedPattern = {
  id: string
  kind: Kind
  /** The name of the component, or the method and the path of the operation. */
  subject: string | null
}

export type NamesRecord = {
  /** The pin of `@skmtc/core` in the root `deno.json`. */
  core: string
  /** The pin of `@skmtc/cake-shop` in the root `deno.json`. */
  cakeShop: string
  patterns: RecordedPattern[]
  generators: Record<string, GeneratorCases>
}

/** The record of each stock generator over each pattern of Names. */
const toNamesRecord = async (): Promise<NamesRecord> => {
  const subjects = toPatternSubjects(names31, patterns)
  const generators = await listGenerators(undefined)
  const scored = await Promise.all(
    generators.map(async generator => ({
      folder: generator.folder,
      cases: await scoreGenerator(generator, subjects)
    }))
  )

  return {
    core: await readPin('@skmtc/core'),
    cakeShop: await readPin('@skmtc/cake-shop'),
    patterns: patterns.map(pattern => ({
      id: pattern.id,
      kind: pattern.kind,
      subject: subjects.find(({ id }) => id === pattern.id)?.name ?? null
    })),
    generators: Object.fromEntries(scored.flatMap(({ folder, cases }) => (cases === null ? [] : [[folder, cases]])))
  }
}

/** The compile of the output of one generator for each pattern. */
export type CompiledGenerator = {
  /** The checker of the generator in `.scripts/scorecard-setups.ts`. */
  checker: string
  /** The buckets of the errors of each pattern whose run wrote a file. No bucket: the output compiles. */
  patterns: Record<string, string[]>
}

/**
 * The compile record. CI does not write it: it needs the tool of each
 * language. `deno task names --compile` writes it on a machine that has them.
 */
export type CompileRecord = {
  /** The pin of `@skmtc/core` at the last compile. */
  core: string
  /** The pin of `@skmtc/cake-shop` at the last compile. */
  cakeShop: string
  generators: Record<string, CompiledGenerator>
}

const EMPTY_COMPILE: CompileRecord = { core: '', cakeShop: '', generators: {} }

const isStringList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every(item => typeof item === 'string')

const toCompiledGenerator = (value: unknown): CompiledGenerator => {
  const { checker, patterns } = toRecord(value)

  return {
    checker: typeof checker === 'string' ? checker : '',
    patterns: Object.fromEntries(Object.entries(toRecord(patterns)).flatMap(([id, buckets]) => (isStringList(buckets) ? [[id, buckets]] : [])))
  }
}

/** The compile record of a file, or an empty one for a file that is not there. */
export const toCompileRecord = (text: string): CompileRecord => {
  if (text === '') {
    return EMPTY_COMPILE
  }

  const { core, cakeShop, generators } = toRecord(JSON.parse(text))

  return {
    core: typeof core === 'string' ? core : '',
    cakeShop: typeof cakeShop === 'string' ? cakeShop : '',
    generators: Object.fromEntries(
      Object.entries(toRecord(generators)).map(([folder, compiled]) => [folder, toCompiledGenerator(compiled)])
    )
  }
}

/** The compile of each pattern of one generator, or `null` for a generator with no checker. */
const compileGenerator = async (
  generator: Awaited<ReturnType<typeof listGenerators>>[number],
  subjects: CaseSubject[]
): Promise<CompiledGenerator | null> => {
  const runner = await toRunner(generator)
  const checker = generator.setup.check

  if (runner === null || checker === undefined) {
    return null
  }

  const compiled: [string, string[]][] = []

  for (const { id, document } of subjects.filter(subject => subject.kind === runner.kind)) {
    const { artifacts } = runner.run(document)

    if (artifacts !== undefined && Object.keys(artifacts).length > 0) {
      compiled.push([id, await toCompileBuckets({ checker, artifacts, setup: generator.setup })])
      console.error(`${generator.folder} ${id}: ${compiled.at(-1)?.[1].length === 0 ? 'ok' : 'does not compile'}`)
    }
  }

  return { checker, patterns: Object.fromEntries(compiled) }
}

/** A compile record with one more generator, in the order of the folders. */
const withGenerator = async (record: CompileRecord, folder: string, compiled: CompiledGenerator): Promise<CompileRecord> => ({
  core: await readPin('@skmtc/core'),
  cakeShop: await readPin('@skmtc/cake-shop'),
  generators: Object.fromEntries(
    Object.entries({ ...record.generators, [folder]: compiled }).toSorted(([left], [right]) => left.localeCompare(right))
  )
})

/**
 * The compile record with the generators of `only` compiled again, or all of
 * them. It writes the record after each generator: a compile of each
 * generator takes hours, and a run that stops keeps what it has.
 */
const toCompiledRecord = async (before: CompileRecord, only: string[] | undefined): Promise<CompileRecord> => {
  const subjects = toPatternSubjects(names31, patterns)
  const generators = await listGenerators(only)

  return await generators.reduce(async (pending, generator) => {
    const record = await pending
    const compiled = await compileGenerator(generator, subjects)

    if (compiled === null) {
      return record
    }

    const next = await withGenerator(record, generator.folder, compiled)

    await Deno.writeTextFile(COMPILE_FILE, toRecordText(next))

    return next
  }, Promise.resolve(before))
}

/** One row for each compiled generator: the patterns that compile, and those that do not. */
export const toCompileTable = ({ generators }: CompileRecord): string[] => {
  const rows = Object.entries(generators).map(([folder, { checker, patterns: compiled }]) => {
    const failed = Object.values(compiled).filter(buckets => buckets.length > 0).length

    return `| ${[folder, checker, Object.keys(compiled).length - failed, failed].join(' | ')} |`
  })

  return ['| Generator | Checker | Patterns that compile | Patterns that do not |', '| --- | --- | --- | --- |', ...rows]
}

/** The patterns of one generator whose output does not compile, each with its errors. */
export const toCompileSection = (folder: string, { patterns: compiled }: CompiledGenerator): string[] => {
  const lines = Object.entries(compiled)
    .filter(([, buckets]) => buckets.length > 0)
    .map(([id, buckets]) => `- \`${id}\`: ${buckets.join('; ')}`)

  return lines.length === 0 ? [] : [`### ${folder}: compile`, '', ...lines, '']
}

/** The part of the page for the compile record, or nothing for an empty record. */
const toCompilePart = (compile: CompileRecord): string[] =>
  Object.keys(compile.generators).length === 0
    ? []
    : [
        '## Does the output compile',
        '',
        'For each pattern whose run wrote a file, the checker of the language',
        'compiles the output of that pattern. CI does not run this part: it needs',
        'the tool of each language. `deno task names --compile` writes it.',
        '',
        `Compiled with \`${compile.core}\` and \`${compile.cakeShop}\`.`,
        '',
        ...toCompileTable(compile),
        '',
        ...Object.entries(compile.generators).flatMap(([folder, compiled]) => toCompileSection(folder, compiled))
      ]

/** The folders of the generators of a kind, in order. */
const toFolders = (kind: Kind, { generators }: NamesRecord): string[] =>
  Object.keys(generators)
    .filter(folder => generators[folder].kind === kind)
    .toSorted()

/** One row for each pattern of a kind, and one column for each generator of that kind. */
export const toPatternTable = (kind: Kind, record: NamesRecord): string[] => {
  const folders = toFolders(kind, record)
  const rows = record.patterns
    .filter(pattern => pattern.kind === kind)
    .map(({ id }) => {
      const cells = folders.map(folder => record.generators[folder].states[id] ?? '-')

      return `| ${[`\`${id}\``, ...cells].join(' | ')} |`
    })

  return [
    `| ${['Pattern', ...folders.map(folder => folder.slice('gen-'.length))].join(' | ')} |`,
    `| ${['---', ...folders.map(() => '---')].join(' | ')} |`,
    ...rows
  ]
}

/** The number of patterns in each state, for each generator of a kind. */
export const toCountTable = (kind: Kind, record: NamesRecord): string[] => {
  const states = ['rendered', 'fallback', 'no file', 'failed', 'skipped']
  const rows = toFolders(kind, record).map(folder => {
    const values = Object.values(record.generators[folder].states)
    const counts = states.map(state => values.filter(value => value === state).length)

    return `| ${[folder, ...counts].join(' | ')} |`
  })

  return [`| ${['Generator', ...states].join(' | ')} |`, `| ${['---', ...states.map(() => '---')].join(' | ')} |`, ...rows]
}

/** The page, from the record and the patterns. */
export const toNamesPage = (record: NamesRecord, list: Pattern[], compile: CompileRecord = EMPTY_COMPILE): string =>
  [
    '# Patterns that are hard to render, by generator',
    '',
    '<!-- `deno task names --update` writes this page. Do not edit it. -->',
    '',
    'A pattern is a part of a valid OpenAPI document that is hard to write as',
    'code: a property with the key `class`, two keys that give one name, a',
    'component that is a string, a date-time in a path. Skmtc parses each pattern',
    'with no issue. This page shows what each stock generator writes for it.',
    '',
    `Each pattern is one entry of [Cake Shop Names](${README}), a document of`,
    `Skmtc with each pattern once. [The list of patterns](${PATTERNS}) says what each`,
    'pattern has and why it needs care. Each generator runs over a document with',
    `only that pattern, in OpenAPI ${VERSION}.`,
    '',
    `Record: \`${record.core}\` and \`${record.cakeShop}\`.`,
    '',
    '## States',
    '',
    '| State | Meaning |',
    '| --- | --- |',
    '| rendered | The generator wrote code for the subject, with no fallback type |',
    '| fallback | The generator wrote code with a fallback type, such as `unknown` in TypeScript |',
    '| no file | The run completed, and it wrote no file for the schema |',
    '| failed | The run failed. The section of the generator has the cause |',
    '| skipped | The generator wrote no file for the operation |',
    '',
    'A state says that the generator wrote code. It does not say that the',
    'code compiles, or that it is correct. A fallback type is the correct',
    'code for a pattern with no type, such as the empty schema.',
    '',
    '## Model generators',
    '',
    'The subject of a pattern is one component schema of it.',
    '',
    ...toCountTable('model', record),
    '',
    ...toPatternTable('model', record),
    '',
    '## Operation generators',
    '',
    'The subject of a pattern is its operation.',
    '',
    ...toCountTable('operation', record),
    '',
    ...toPatternTable('operation', record),
    '',
    ...toCompilePart(compile),
    '## Each pattern',
    '',
    ...list.map(({ id, title }) => `- \`${id}\`: ${title}`),
    '',
    '## Each generator',
    '',
    'The patterns that a generator does not render.',
    '',
    ...Object.entries(record.generators)
      .toSorted(([left], [right]) => left.localeCompare(right))
      .flatMap(([folder, cases]) => toGeneratorSection(folder, cases))
  ].join('\n')

/** The folders after `--generators`, with commas between them. */
const toOnly = (args: string[]): string[] | undefined => {
  const index = args.indexOf('--generators')

  return index === -1 ? undefined : (args[index + 1] ?? '').split(',').filter(Boolean)
}

const main = async (args: string[]): Promise<number> => {
  const before = toCompileRecord(await readText(COMPILE_FILE))
  const compile = args.includes('--compile') ? await toCompiledRecord(before, toOnly(args)) : before
  const record = await toNamesRecord()
  const page = toNamesPage(record, patterns, compile)

  if (args.includes('--compile')) {
    await Deno.writeTextFile(COMPILE_FILE, toRecordText(compile))
    await Deno.writeTextFile(RECORD_FILE, toRecordText(record))
    await Deno.writeTextFile(PAGE_FILE, page)

    return 0
  }

  if (args.includes('--update')) {
    await Deno.writeTextFile(RECORD_FILE, toRecordText(record))
    await Deno.writeTextFile(PAGE_FILE, page)

    return 0
  }

  if (args.includes('--check')) {
    const stale = [
      ...((await readText(RECORD_FILE)) === toRecordText(record) ? [] : ['.scripts/names.json']),
      ...((await readText(PAGE_FILE)) === page ? [] : ['NAMES.md'])
    ]

    stale.forEach(file => console.error(`${file} is not what the generators write now.`))

    if (stale.length > 0) {
      console.error('\nRun `deno task names --update`, read the difference, and commit both files.')
    }

    return stale.length > 0 ? 1 : 0
  }

  console.log(page)

  return 0
}

if (import.meta.main) {
  Deno.exit(await main(Deno.args))
}

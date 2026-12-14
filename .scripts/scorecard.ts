#!/usr/bin/env -S deno run --allow-read --allow-write --allow-env --allow-sys --allow-run
/**
 * The scorecard: each stock generator over a fixed list of real documents.
 *
 * For each generator and each document it answers two questions, and for
 * each generator a third:
 *
 * 1. Does the run complete? The generator runs through `toArtifacts`, with
 *    the generators it inserts and the settings it needs
 *    (`scorecard-setups.ts`). Each fault goes into a bucket: its message
 *    with the names removed.
 * 2. Does the output compile? For a generator with a checker, and a run
 *    that completed: `deno check`, `pyright` with an import of each module,
 *    `go vet`, `kotlinc`, `dotnet build` or `scala-cli compile` (`scorecard-checks.ts`).
 * 3. How much of a document does it render? The generator runs over each
 *    component of the fixture `test-support/coverage.openapi.json` (each
 *    operation, for an operation generator). A component is rendered, is
 *    rendered as a fallback type (`unknown`, `any`, `object`), or its run
 *    failed. The generator also runs over the whole fixture, for a fault
 *    that needs two components together. The fallback types are also
 *    counted in the output of each document of the compile stage
 *    (`scorecard-coverage.ts`). A model generator must have its fallback
 *    types in `scorecard-setups.ts`.
 *
 * The record is `scorecard.json`. The documents are not in the repository:
 * `scorecard-documents.json` lists their paths in a folder, with a SHA-256
 * for each.
 *
 * Run from the root of the repository:
 *
 *   deno task scorecard <documents-dir>            prints the table
 *   deno task scorecard <documents-dir> --check    fails when a number is worse than the record
 *   deno task scorecard <documents-dir> --update   writes the record
 *   deno task scorecard <documents-dir> --pick 13  writes the list: every 13th document of the folder
 *
 * `--stages` takes the stages to run, with a comma between them: `run`,
 * `compile` and `coverage`. The run stage always runs. `--stages run` needs
 * no tool, and `--stages coverage` needs none either: the fixture's output
 * is compiled only when the compile stage runs. `--generators a,b` takes
 * only those folders. Both are for a quick look: `--check` and `--update`
 * then compare and write only what ran.
 *
 * Not covered, so a green check is not read as more than it is: a part of a
 * schema that a generator leaves out with no fallback type in its place,
 * whether a value serializes correctly, and each document that is not in
 * the list.
 */
import { StackTrail } from '@skmtc/core/StackTrail'
import { toArtifacts } from '@skmtc/core/toArtifacts'
import { encodeHex } from '@std/encoding/hex'
import { join, relative } from '@std/path'
import { walk } from '@std/fs/walk'
import { compile } from './scorecard-checks.ts'
import {
  hasSubjects,
  MODEL,
  toCoverageRecord,
  toCoverageRegressions,
  toFallbackTypes,
  toOutcome,
  toSubjects,
  type CoverageRecord,
  type DocumentOutput
} from './scorecard-coverage.ts'
import {
  compileLimits,
  MAX_COMPILED_FILES,
  setups,
  type Checker,
  type Setup
} from './scorecard-setups.ts'

const ROOT = new URL('../', import.meta.url)
const DOCUMENTS_FILE = new URL('./scorecard-documents.json', import.meta.url)
const RECORD_FILE = new URL('./scorecard.json', import.meta.url)
const FIXTURE_FILE = new URL('test-support/coverage.openapi.json', ROOT)

/** A document larger than this is not in the list: a run of it takes too long for a check. */
const MAX_DOCUMENT_BYTES = 3_000_000

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

export type ListedDocument = {
  /** From the documents folder. */
  path: string
  sha256: string
}

/** How many documents have a bucket. */
export type Buckets = Record<string, number>

export type StageRecord = {
  /** The documents of the stage. */
  documents: number
  /** The documents with a fault. */
  failed: number
  buckets: Buckets
}

export type GeneratorRecord = {
  language: string
  /** The folders of the generators it inserts. A fault of one of them is not its own. */
  inserts: string[]
  run: StageRecord
  /** `null`: the generator has no checker, or the stage did not run. */
  compile: StageRecord | null
  /** `null`: the stage did not run. */
  coverage: CoverageRecord | null
}

export type ScorecardRecord = {
  /** The pin of `@skmtc/core` in the root `deno.json`. */
  core: string
  generators: Record<string, GeneratorRecord>
}

/** What a message can start with that says where it was thrown, and not what is wrong. */
const PREFIXES = /^(Invariant failed|render phase failed|generate phase failed): /

/**
 * A message with what differs from one document to the next removed. Two
 * faults with one cause are then one bucket.
 *
 * Removed: text in quotes, text in brackets, a pointer into the document, the
 * name of a generator, numbers, and the name that a message of the form
 * `<name> is …, which gen-x cannot render` starts with. The bucket ends at
 * the first `: `, where a message goes on to say what to do.
 */
export const toBucket = (message: string): string =>
  message
    .replace(PREFIXES, '')
    .replace(/'[^']*'/g, "'…'")
    .replace(/"[^"]*"/g, '"…"')
    .replace(/\[[^\]]*\]/g, '[…]')
    .replace(/#\/\S*/g, '#/…')
    .replace(/\bgen-[a-z-]+/g, 'gen-…')
    .replace(/^\S+ (?=.*, which )/, '… ')
    // The code of a compiler error stays: `TS2589`, `CS0246`.
    .replace(/(?<!(?:TS|CS)\d*)\d+/g, 'N')
    .split(': ')[0]
    .slice(0, 140)

/** The faults of a failed run, from the message of its `RUN_FAILED` issue: one line for each kind of fault. */
export const toRunFaults = (message: string): string[] =>
  message
    .split('\n')
    .filter(line => line.trim() !== '')
    .filter(line => !line.startsWith('  in ') && !line.startsWith('  and '))
    .filter(line => !line.includes('Generation failed for'))

const sha256 = async (bytes: Uint8Array<ArrayBuffer>): Promise<string> =>
  encodeHex(await crypto.subtle.digest('SHA-256', bytes))

/** Every `step`th OpenAPI 3 JSON document of the folder, in the order of their paths. */
const pickDocuments = async (folder: string, step: number): Promise<ListedDocument[]> => {
  const paths: string[] = []

  for await (const entry of walk(folder, { exts: ['.json'], includeDirs: false })) {
    paths.push(relative(folder, entry.path))
  }

  const picked: ListedDocument[] = []

  for (const path of paths.toSorted().filter((_, index) => index % step === 0)) {
    const bytes = await Deno.readFile(join(folder, path))
    const document: unknown = bytes.length > MAX_DOCUMENT_BYTES ? undefined : tryParse(bytes)

    if (isRecord(document) && typeof document.openapi === 'string' && document.openapi.startsWith('3.')) {
      picked.push({ path, sha256: await sha256(bytes) })
    }
  }

  return picked
}

const tryParse = (bytes: Uint8Array): unknown => {
  try {
    return JSON.parse(new TextDecoder().decode(bytes))
  } catch {
    return undefined
  }
}

type ReadDocument = {
  /** From the documents folder. */
  path: string
  document: unknown
}

/** The documents of the list. One that is not in the folder, or that changed, is an error that names it. */
const readDocuments = async (folder: string): Promise<ReadDocument[]> => {
  const listed: ListedDocument[] = JSON.parse(await Deno.readTextFile(DOCUMENTS_FILE))
  const documents: ReadDocument[] = []

  for (const { path, sha256: expected } of listed) {
    const bytes = await Deno.readFile(join(folder, path)).catch(() => {
      throw new Error(`The document '${path}' of scorecard-documents.json is not in '${folder}'.`)
    })

    if ((await sha256(bytes)) !== expected) {
      throw new Error(
        `The document '${path}' in '${folder}' is not the one of scorecard-documents.json: its SHA-256 differs.`
      )
    }

    documents.push({ path, document: JSON.parse(new TextDecoder().decode(bytes)) })
  }

  return documents
}

type Generator = {
  /** The folder of the package. */
  folder: string
  language: string
  /** The folders of the generators it inserts, and of those they insert. */
  peers: string[]
  setup: Setup
}

const readImports = async (folder: string): Promise<string[]> => {
  const config: unknown = JSON.parse(await Deno.readTextFile(new URL(`${folder}/deno.json`, ROOT)))

  return isRecord(config) && isRecord(config.imports) ? Object.keys(config.imports) : []
}

/** The generators a generator inserts, from the imports of its `deno.json`, and those they insert. */
const toPeers = async (folder: string, seen: string[] = []): Promise<string[]> => {
  const direct = (await readImports(folder))
    .filter(name => name.startsWith('@skmtc/gen-'))
    .map(name => name.slice('@skmtc/'.length))
    .filter(name => name !== folder && !seen.includes(name))

  const peers = [...seen, ...direct]
  const deeper = await Promise.all(direct.map(peer => toPeers(peer, peers)))

  return [...new Set([...direct, ...deeper.flat()])]
}

const toLanguage = async (folder: string): Promise<string> => {
  const language = (await readImports(folder)).find(name => name.startsWith('@skmtc/lang-'))

  // The Markdown generators carry their language themselves.
  return folder.startsWith('gen-md-') ? 'markdown' : (language?.slice('@skmtc/lang-'.length) ?? 'none')
}

export const listGenerators = async (only: string[] | undefined): Promise<Generator[]> => {
  const folders: string[] = []

  for await (const entry of Deno.readDir(ROOT)) {
    if (entry.isDirectory && entry.name.startsWith('gen-') && (only?.includes(entry.name) ?? true)) {
      folders.push(entry.name)
    }
  }

  return await Promise.all(
    folders.toSorted().map(async folder => ({
      folder,
      language: await toLanguage(folder),
      peers: await toPeers(folder),
      setup: setups[folder] ?? {}
    }))
  )
}

type Entry = {
  id: string
  /** `model` for a model generator. */
  type: string
}

const isEntry = (value: unknown): value is Entry =>
  isRecord(value) && typeof value.id === 'string' && typeof value.type === 'string'

/** The entry of a generator: the default export of its `mod.ts`. */
export const loadEntry = async (folder: string): Promise<Entry> => {
  const module: unknown = await import(new URL(`${folder}/mod.ts`, ROOT).href)

  if (!isRecord(module) || !isEntry(module.default)) {
    throw new Error(`'${folder}/mod.ts' has no entry as its default export.`)
  }

  return module.default
}

type RunResult = {
  /** The files of a run that completed. */
  artifacts: Record<string, string> | undefined
  /** The buckets of a run that failed. */
  buckets: string[]
}

type RunArgs = {
  entry: Entry
  peers: Entry[]
  setup: Setup
  document: unknown
}

/** One generator over one document, with the generators it inserts in the stack and skipped. */
export const runGenerator = ({ entry, peers, setup, document }: RunArgs): RunResult => {
  const stack = Object.fromEntries([entry, ...peers].map(item => [item.id, item]))

  try {
    const { artifacts, manifest } = toArtifacts({
      traceId: 'scorecard',
      spanId: 'scorecard',
      // @ts-expect-error a document from a file has no type: the run reports one that is not OpenAPI
      document: { type: 'oas', value: document },
      settings: { basePath: './out', skip: peers.map(peer => peer.id), ...setup.settings },
      stackTrail: new StackTrail([]),
      // @ts-expect-error an entry of any generator: the map is generic over one enrichment type
      toGeneratorConfigMap: () => stack,
      startAt: Date.now(),
      silent: true
    })

    const failed = manifest.parseIssues.filter(issue => issue.type === 'RUN_FAILED')

    return failed.length === 0
      ? { artifacts, buckets: [] }
      : {
          artifacts: undefined,
          buckets: [...new Set(failed.flatMap(issue => toRunFaults(issue.message)).map(toBucket))]
        }
  } catch (error) {
    return { artifacts: undefined, buckets: [toBucket(error instanceof Error ? error.message : String(error))] }
  }
}

const toStageRecord = (bucketsOfEach: string[][]): StageRecord => ({
  documents: bucketsOfEach.length,
  failed: bucketsOfEach.filter(buckets => buckets.length > 0).length,
  buckets: Object.fromEntries(
    Object.entries(Object.groupBy(bucketsOfEach.flat(), bucket => bucket))
      .map(([bucket, hits]): [string, number] => [bucket, hits?.length ?? 0])
      .toSorted(([first], [second]) => first.localeCompare(second))
  )
})

/** The run of one document of the list. */
type DocumentRun = RunResult & {
  /** The path of the document in the documents folder. */
  path: string
}

type CompiledArgs = {
  checker: Checker
  runs: DocumentRun[]
}

/** The output of the documents of the compile stage: the first runs that completed and that are small enough, up to the limit of the checker. */
const toCompiled = ({ checker, runs }: CompiledArgs): DocumentOutput[] =>
  runs
    .flatMap(({ path, artifacts }) => (artifacts === undefined ? [] : [{ path, artifacts }]))
    .filter(({ artifacts }) => {
      const files = Object.keys(artifacts).length

      return files > 0 && files <= MAX_COMPILED_FILES
    })
    .slice(0, compileLimits[checker])

type CompileBucketsArgs = {
  checker: Checker
  artifacts: Record<string, string>
  setup: Setup
}

/** The buckets of the compile of one run's output. */
export const toCompileBuckets = async ({ checker, artifacts, setup }: CompileBucketsArgs): Promise<string[]> => {
  const errors = await compile({
    checker,
    artifacts,
    imports: setup.imports ?? {},
    baseFiles: [setup.baseFiles ?? []].flat().map(folder => new URL(`${folder}/`, ROOT)),
    crates: setup.crates ?? []
  })

  return [...new Set(errors.map(toBucket))].toSorted()
}

type CompileStageArgs = {
  checker: Checker
  runs: DocumentRun[]
  setup: Setup
}

const toCompileRecord = async ({ checker, runs, setup }: CompileStageArgs): Promise<StageRecord> => {
  const bucketsOfEach: string[][] = []

  for (const { artifacts } of toCompiled({ checker, runs })) {
    bucketsOfEach.push(await toCompileBuckets({ checker, artifacts, setup }))
  }

  return toStageRecord(bucketsOfEach)
}

type ModelSetupArgs = {
  folder: string
  entry: Entry
  setup: Setup
}

/**
 * The checker and the fallback types that the coverage stage reads. A model
 * generator with no fallback types is an error: every component would count
 * as rendered. An operation generator has none: its files are not read.
 */
export const toModelSetup = ({ folder, entry, setup }: ModelSetupArgs): Pick<Setup, 'check' | 'fallbacks'> => {
  if (entry.type !== MODEL) {
    return { check: setup.check, fallbacks: undefined }
  }

  if (setup.fallbacks === undefined) {
    throw new Error(
      `'${folder}' is a model generator with no \`fallbacks\` in .scripts/scorecard-setups.ts. Add the types it writes when it gives up on a schema.`
    )
  }

  return { check: setup.check, fallbacks: setup.fallbacks }
}

type CoverageStageArgs = {
  folder: string
  entry: Entry
  /** One generator over one document. */
  run: (document: unknown) => RunResult
  /** The runs of the run stage. */
  runs: DocumentRun[]
  setup: Setup
  fixture: unknown
  compiles: boolean
}

/**
 * The generator over each subject of the fixture, and over the whole
 * fixture. The record keeps the buckets of the run of the whole fixture.
 * When that run fails, the compile takes the output of each subject whose
 * run completed.
 */
const toCoverage = async ({
  folder,
  entry,
  run,
  runs,
  setup,
  fixture,
  compiles
}: CoverageStageArgs): Promise<CoverageRecord> => {
  const { check: checker, fallbacks } = toModelSetup({ folder, entry, setup })
  const results = toSubjects({ document: fixture, type: entry.type }).map(({ name, document }) => ({
    name,
    ...run(document)
  }))
  const whole = run(fixture)
  const artifacts: Record<string, string> =
    whole.artifacts ?? Object.assign({}, ...results.map(result => result.artifacts))

  return toCoverageRecord({
    outcomes: results.map(result => toOutcome({ ...result, fallbacks })),
    fixture: whole.buckets,
    compile:
      compiles && checker !== undefined && Object.keys(artifacts).length > 0
        ? await toCompileBuckets({ checker, artifacts, setup })
        : null,
    fallbackTypes:
      checker === undefined || fallbacks === undefined
        ? null
        : toFallbackTypes({ runs: toCompiled({ checker, runs }), fallbacks })
  })
}

export type Stage = 'run' | 'compile' | 'coverage'

type ScoreArgs = {
  generator: Generator
  documents: ReadDocument[]
  fixture: unknown
  stages: Stage[]
}

const scoreGenerator = async ({
  generator,
  documents,
  fixture,
  stages
}: ScoreArgs): Promise<GeneratorRecord> => {
  const entry = await loadEntry(generator.folder)
  const peers = await Promise.all(generator.peers.map(loadEntry))
  const { setup } = generator

  // The settings of each generator it inserts are needed too.
  const settings = Object.assign({}, ...generator.peers.map(peer => setups[peer]?.settings), setup.settings)
  const run = (document: unknown): RunResult => runGenerator({ entry, peers, setup: { settings }, document })
  const runs = documents.map(({ path, document }) => ({ path, ...run(document) }))
  const compiles = stages.includes('compile')

  return {
    language: generator.language,
    inserts: generator.peers,
    run: toStageRecord(runs.map(({ buckets }) => buckets)),
    compile:
      compiles && setup.check !== undefined
        ? await toCompileRecord({ checker: setup.check, runs, setup })
        : null,
    coverage:
      stages.includes('coverage') && setup.standalone !== false && hasSubjects(entry.type)
        ? await toCoverage({ folder: generator.folder, entry, run, runs, setup, fixture, compiles })
        : null
  }
}

/** The generators that have a bucket of the run stage as their own: not one that a generator they insert has too. */
export const toOrigins = (bucket: string, generators: Record<string, GeneratorRecord>): string[] =>
  Object.entries(generators)
    .filter(([, { run }]) => bucket in run.buckets)
    .filter(([, { inserts }]) => !inserts.some(peer => bucket in (generators[peer]?.run.buckets ?? {})))
    .map(([folder]) => folder)

/**
 * Where a bucket of the run stage is to be fixed, from the generators that
 * have it as their own: in more than one language it is core's, in each
 * generator of one language that inserts no other it is the language
 * package's, and else it is the generator's.
 */
export const toLevel = (bucket: string, generators: Record<string, GeneratorRecord>): string => {
  const origins = toOrigins(bucket, generators)
  const languages = new Set(origins.map(folder => generators[folder].language))

  if (languages.size > 1) {
    return 'core'
  }

  const roots = Object.values(generators).filter(
    ({ language, inserts }) => languages.has(language) && inserts.length === 0
  )

  return origins.length > 1 && origins.length === roots.length ? 'language package' : 'generator'
}

/** The stages with a fault for each document. */
const DOCUMENT_STAGES: ('run' | 'compile')[] = ['run', 'compile']

/** Every stage. The run stage always runs: the other two read its runs. */
export const STAGES: Stage[] = ['run', 'compile', 'coverage']

/** The stages of `--stages a,b`. With no flag, every stage. A name that is not a stage is an error that names it. */
export const toStages = (flag: string | undefined): Stage[] => {
  const names = flag?.split(',') ?? STAGES
  const unknown = names.filter(name => !STAGES.some(stage => stage === name))

  if (unknown.length > 0) {
    throw new Error(`'${unknown.join("', '")}' is not a stage. The stages are ${STAGES.join(', ')}.`)
  }

  return STAGES.filter(stage => stage === 'run' || names.includes(stage))
}

/**
 * What is worse than the record: a stage with more faults, a bucket that the
 * record does not have, and for the coverage stage what
 * `toCoverageRegressions` gives. A stage that did not run, or that the
 * record does not have, is not compared.
 */
export const toRegressions = (recorded: ScorecardRecord, current: ScorecardRecord): string[] =>
  Object.entries(current.generators).flatMap(([folder, generator]) => {
    const before = recorded.generators[folder]

    if (before === undefined) {
      return [`${folder}: not in the record`]
    }

    const then = before.coverage ?? null
    const now = generator.coverage

    return [
      ...DOCUMENT_STAGES.flatMap(stage => toStageRegressions({ folder, stage, then: before[stage], now: generator[stage] })),
      ...(now === null || then === null ? [] : toCoverageRegressions({ folder, then, now }))
    ]
  })

type StageRegressionsArgs = {
  folder: string
  stage: string
  then: StageRecord | null
  now: StageRecord | null
}

const toStageRegressions = ({ folder, stage, then, now }: StageRegressionsArgs): string[] =>
  now === null || then === null
    ? []
    : [
        ...(now.failed > then.failed
          ? [`${folder}: ${stage} failed for ${now.failed} documents, and the record has ${then.failed}`]
          : []),
        ...Object.keys(now.buckets)
          .filter(bucket => !(bucket in then.buckets))
          .map(bucket => `${folder}: new in ${stage}: ${bucket}`)
      ]

const readRecord = async (): Promise<ScorecardRecord> =>
  JSON.parse(await Deno.readTextFile(RECORD_FILE).catch(() => '{"core":"","generators":{}}'))

/** The coverage that ran, with the compile of the fixture of the record when the compile stage did not run. */
const toUpdatedCoverage = (
  then: CoverageRecord | null,
  now: CoverageRecord | null
): CoverageRecord | null => (now === null ? then : { ...now, compile: now.compile ?? then?.compile ?? null })

/**
 * The record with what ran: a generator that did not run keeps its entry,
 * and one whose compile stage or coverage stage did not run keeps that
 * stage.
 */
export const toUpdated = (recorded: ScorecardRecord, current: ScorecardRecord): ScorecardRecord => ({
  core: current.core,
  generators: Object.fromEntries(
    Object.entries({
      ...recorded.generators,
      ...Object.fromEntries(
        Object.entries(current.generators).map(([folder, generator]) => [
          folder,
          {
            ...generator,
            compile: generator.compile ?? recorded.generators[folder]?.compile ?? null,
            coverage: toUpdatedCoverage(recorded.generators[folder]?.coverage ?? null, generator.coverage)
          }
        ])
      )
    }).toSorted(([first], [second]) => first.localeCompare(second))
  )
})

const toFallbackTypesCell = (counts: number[]): string =>
  `${counts.reduce((sum, count) => sum + count, 0)} in ${counts.length}`

/** The cells of the coverage stage: rendered, as a fallback, failed, and the fallback types in the documents of the compile stage. */
export const toCoverageCells = (coverage: CoverageRecord | null): string[] =>
  coverage === null
    ? ['-', '-', '-', '-']
    : [
        `${coverage.rendered} of ${coverage.subjects}`,
        `${coverage.fallback.length}`,
        `${Object.keys(coverage.failed).length}`,
        coverage.fallbackTypes === null ? '-' : toFallbackTypesCell(Object.values(coverage.fallbackTypes))
      ]

const toRow = (folder: string, { language, run, compile, coverage }: GeneratorRecord): string => {
  const [rendered, fallback, failed, fallbackTypes] = toCoverageCells(coverage)

  return [
    folder.padEnd(34),
    language.padEnd(11),
    `${run.failed} of ${run.documents}`.padEnd(12),
    (compile === null ? '-' : `${compile.failed} of ${compile.documents}`).padEnd(16),
    rendered.padEnd(9),
    fallback.padEnd(9),
    failed.padEnd(7),
    fallbackTypes
  ].join(' ')
}

/** The lines under the table for one generator: its fallbacks, its failed subjects, and the compile of the fixture. */
const toCoverageLines = (folder: string, coverage: CoverageRecord | null): string[] =>
  coverage === null
    ? []
    : [
        ...(coverage.fallback.length > 0 ? [`  ${folder}: as a fallback: ${coverage.fallback.join(', ')}`] : []),
        ...Object.entries(coverage.failed).map(
          ([name, buckets]) => `  ${folder}: failed: ${name}: ${buckets.join('; ')}`
        ),
        ...coverage.fixture.map(bucket => `  ${folder}: the run of the whole fixture failed: ${bucket}`),
        ...(coverage.compile ?? []).map(bucket => `  ${folder}: the fixture does not compile: ${bucket}`)
      ]

const printTable = ({ generators }: ScorecardRecord): void => {
  console.log(
    [
      'generator'.padEnd(34),
      'language'.padEnd(11),
      'runs failed'.padEnd(12),
      'compiles failed'.padEnd(16),
      'rendered'.padEnd(9),
      'fallback'.padEnd(9),
      'failed'.padEnd(7),
      'fallback types in documents'
    ].join(' ')
  )

  Object.entries(generators).forEach(([folder, generator]) => console.log(toRow(folder, generator)))

  const coverageLines = Object.entries(generators).flatMap(([folder, { coverage }]) =>
    toCoverageLines(folder, coverage)
  )

  if (coverageLines.length > 0) {
    console.log('\nThe fixture: what each generator does not render in full:')
    coverageLines.forEach(line => console.log(line))
  }

  const buckets = [...new Set(Object.values(generators).flatMap(({ run }) => Object.keys(run.buckets)))]

  if (buckets.length > 0) {
    console.log('\nWhy runs fail, where to fix it, and the generators that have the fault as their own:')
    buckets.toSorted().forEach(bucket => {
      console.log(`  [${toLevel(bucket, generators)}] ${bucket}`)
      console.log(`      ${toOrigins(bucket, generators).join(', ')}`)
    })
  }

  const compileFaults = Object.entries(generators).flatMap(([folder, { compile }]) =>
    Object.entries(compile?.buckets ?? {}).map(([bucket, documents]) => `  ${folder}: ${bucket} (${documents})`)
  )

  if (compileFaults.length > 0) {
    console.log('\nWhy output does not compile, with the number of documents:')
    compileFaults.forEach(fault => console.log(fault))
  }
}

const readCorePin = async (): Promise<string> => {
  const config: unknown = JSON.parse(await Deno.readTextFile(new URL('deno.json', ROOT)))
  const pin = isRecord(config) && isRecord(config.imports) ? config.imports['@skmtc/core'] : undefined

  return typeof pin === 'string' ? pin : 'unknown'
}

const toFlag = (args: string[], name: string): string | undefined => {
  const index = args.indexOf(name)

  return index === -1 ? undefined : args[index + 1]
}

const main = async (args: string[]): Promise<number> => {
  const [folder] = args

  if (folder === undefined || folder.startsWith('--')) {
    console.error('Usage: deno task scorecard <documents-dir> [--check | --update | --pick <step>]')

    return 2
  }

  const step = toFlag(args, '--pick')

  if (step !== undefined) {
    const picked = await pickDocuments(folder, Number(step))

    await Deno.writeTextFile(DOCUMENTS_FILE, `${JSON.stringify(picked, null, 2)}\n`)
    console.log(`wrote scorecard-documents.json: ${picked.length} documents`)

    return 0
  }

  const documents = await readDocuments(folder)
  const generators = await listGenerators(toFlag(args, '--generators')?.split(','))
  const stages = toStages(toFlag(args, '--stages'))
  const fixture: unknown = JSON.parse(await Deno.readTextFile(FIXTURE_FILE))
  const scored: [string, GeneratorRecord][] = []

  for (const generator of generators) {
    scored.push([generator.folder, await scoreGenerator({ generator, documents, fixture, stages })])
  }

  const current: ScorecardRecord = { core: await readCorePin(), generators: Object.fromEntries(scored) }

  printTable(current)

  if (args.includes('--update')) {
    const recorded = await readRecord()

    await Deno.writeTextFile(RECORD_FILE, `${JSON.stringify(toUpdated(recorded, current), null, 2)}\n`)
    console.log('\nwrote scorecard.json')

    return 0
  }

  if (args.includes('--check')) {
    const regressions = toRegressions(await readRecord(), current)

    regressions.forEach(regression => console.error(regression))

    if (regressions.length > 0) {
      console.error('\nIf the change is meant, run the scorecard with `--update` and commit scorecard.json.')
    }

    return regressions.length > 0 ? 1 : 0
  }

  return 0
}

if (import.meta.main) {
  Deno.exit(await main(Deno.args))
}

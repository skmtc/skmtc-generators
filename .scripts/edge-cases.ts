/**
 * The table of generator by edge case: what each stock generator writes for
 * each OpenAPI edge case.
 *
 * Cake Shop Full (`@skmtc/cake-shop`) has one site for each edge case,
 * with the id of the case in `x-skmtc-edge-case`. A site that is a component
 * schema is a subject for a model generator. A site that is an operation is
 * a subject for an operation generator. Each subject gets a document of its
 * own, as in the coverage stage of the scorecard, so a fault names its case.
 *
 * `deno task edge-cases` prints the page. `--update` writes the record
 * (`edge-cases.json`) and the page (`EDGE_CASES.md`). `--check` fails when
 * one of them is not what the generators write now. The run needs no tool
 * and no document from outside the repository, so CI runs `--check`.
 */
import { edgeCases } from '@skmtc/cake-shop/edge-cases'
import full30 from '@skmtc/cake-shop/full/3.0' with { type: 'json' }
import full31 from '@skmtc/cake-shop/full/3.1' with { type: 'json' }
import full32 from '@skmtc/cake-shop/full/3.2' with { type: 'json' }
import { toTaggedSites, type TaggedSite } from '@skmtc/cake-shop/full/tagged-sites'
import {
  MODEL,
  NO_FILE,
  OPERATION,
  toComponentDocument,
  toOperationDocument,
  toOutcome,
  type Outcome
} from './scorecard-coverage.ts'
import { setups } from './scorecard-setups.ts'
import { listGenerators, loadEntry, runGenerator, toModelSetup } from './scorecard.ts'

const ROOT = new URL('../', import.meta.url)
const RECORD_FILE = new URL('./edge-cases.json', import.meta.url)
const PAGE_FILE = new URL('EDGE_CASES.md', ROOT)

/** The entry of each case on the reference page has the name of its rule as its heading. */
const REFERENCE = 'https://github.com/skmtc/skmtc/blob/main/deno/docs/reference/openapi-edge-cases.md'

/** What takes a site as its subject: a model generator, or an operation generator. */
export type Kind = 'model' | 'operation'

export type VersionDocument = {
  version: string
  document: unknown
}

/** The documents of Full, the newest version first: a case in two versions is read in the newer one. */
const DOCUMENTS: VersionDocument[] = [
  { version: '3.2', document: full32 },
  { version: '3.1', document: full31 },
  { version: '3.0', document: full30 }
]

/** One edge case as a subject of a run. */
export type CaseSubject = {
  /** The id of the case in the edge case list. */
  id: string
  /** The OpenAPI version of the document that the site is in. */
  version: string
  /** `null`: the site is no schema and no operation, so no generator takes it. */
  kind: Kind | null
  /** The name of the component, or the method and the path of the operation. `null` with no kind. */
  name: string | null
  /** Full with only this subject. `null` with no kind. */
  document: unknown
}

type SiteSubjectArgs = {
  site: TaggedSite
  version: string
  document: unknown
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/**
 * A document with no webhooks. The document of one component has only the
 * components that it refers to, and a webhook of Full refers to others.
 */
const withoutWebhooks = (document: unknown): unknown =>
  isRecord(document) ? Object.fromEntries(Object.entries(document).filter(([key]) => key !== 'webhooks')) : document

/** The subject of a site: a component schema, an operation, or neither. */
export const toSiteSubject = ({ site, version, document }: SiteSubjectArgs): CaseSubject => {
  const [first, second, third] = site.path
  const base = { id: site.id, version }

  if (site.path.length === 3 && first === 'components' && second === 'schemas') {
    return {
      ...base,
      kind: 'model',
      name: third,
      document: withoutWebhooks(toComponentDocument({ document, component: third }))
    }
  }

  if (site.path.length === 3 && first === 'paths') {
    return {
      ...base,
      kind: 'operation',
      name: `${third.toUpperCase()} ${second}`,
      document: toOperationDocument({ document, path: second, method: third })
    }
  }

  return { ...base, kind: null, name: null, document: null }
}

/** One subject for each case: its site in the first document that has one. */
export const toCaseSubjects = (documents: VersionDocument[]): CaseSubject[] => {
  const subjects = documents.flatMap(({ version, document }) =>
    toTaggedSites(document).map(site => toSiteSubject({ site, version, document }))
  )

  return edgeCases.flatMap(({ id }) => {
    const subject = subjects.find(candidate => candidate.id === id)

    return subject === undefined ? [] : [subject]
  })
}

/**
 * What a generator wrote for a case.
 *
 * - `rendered`: code with no fallback type.
 * - `fallback`: code with a fallback type, such as `unknown`.
 * - `no file`: the run completed with no file for the schema.
 * - `failed`: the run failed.
 * - `skipped`: an operation generator wrote no file for the operation.
 */
export type State = 'rendered' | 'fallback' | 'no file' | 'failed' | 'skipped'

/** The state of an outcome of the coverage stage. A run with no file for its subject is not a failed run. */
export const toState = (outcome: Outcome): State => {
  if (outcome.state !== 'failed') {
    return outcome.state
  }

  return outcome.buckets.length === 1 && outcome.buckets[0] === NO_FILE ? 'no file' : 'failed'
}

export type GeneratorCases = {
  kind: Kind
  /** The state of each case that has a subject for the generator, by the id of the case. */
  states: Record<string, State>
  /** The buckets of each run that failed, by the id of the case. */
  faults: Record<string, string[]>
}

export type RecordedCase = {
  id: string
  version: string
  kind: Kind | null
  /** The name of the subject in Full. */
  subject: string | null
}

export type EdgeCaseRecord = {
  /** The pin of `@skmtc/core` in the root `deno.json`. */
  core: string
  /** The pin of `@skmtc/cake-shop` in the root `deno.json`. */
  cakeShop: string
  cases: RecordedCase[]
  generators: Record<string, GeneratorCases>
}

/** The kind of a generator, from the `type` of its entry. An entry of another type takes no site. */
export const toKind = (type: string): Kind | null => {
  if (type === MODEL) {
    return 'model'
  }

  return type === OPERATION ? 'operation' : null
}

type GeneratorCasesArgs = {
  kind: Kind
  subjects: CaseSubject[]
  /** The outcome of one subject. */
  run: (subject: CaseSubject) => Outcome
}

/** The state of each case whose subject is of the kind of the generator. */
export const toGeneratorCases = ({ kind, subjects, run }: GeneratorCasesArgs): GeneratorCases => {
  const outcomes = subjects
    .filter(subject => subject.kind === kind)
    .map(subject => ({ id: subject.id, outcome: run(subject) }))

  return {
    kind,
    states: Object.fromEntries(outcomes.map(({ id, outcome }) => [id, toState(outcome)])),
    faults: Object.fromEntries(
      outcomes.flatMap(({ id, outcome }) =>
        outcome.state === 'failed' && toState(outcome) === 'failed' ? [[id, outcome.buckets]] : []
      )
    )
  }
}

/** Whether a generator is a private package: it is not a stock generator that a project can install. */
const isPrivate = async (folder: string): Promise<boolean> => {
  const config: unknown = JSON.parse(await Deno.readTextFile(new URL(`${folder}/deno.json`, ROOT)))

  return isRecord(config) && config.private === true
}

type ListedGenerator = Awaited<ReturnType<typeof listGenerators>>[number]

/** One stock generator, ready to run over the document of a subject. */
export type Runner = {
  kind: Kind
  /** The setup of the generator, with the settings of the generators it inserts. */
  setup: ListedGenerator['setup']
  /** The files of a run over a document, or the buckets of a run that failed. */
  run: (document: unknown) => ReturnType<typeof runGenerator>
  /** What a subject of the generator came to. */
  toSubjectOutcome: (subject: CaseSubject) => Outcome
}

/** The runner of one generator, or `null` for a generator that takes no site. */
export const toRunner = async ({ folder, peers: peerFolders, setup }: ListedGenerator): Promise<Runner | null> => {
  const entry = await loadEntry(folder)
  const kind = toKind(entry.type)

  if (kind === null || setup.standalone === false || (await isPrivate(folder))) {
    return null
  }

  const peers = await Promise.all(peerFolders.map(loadEntry))
  const settings = Object.assign({}, ...peerFolders.map(peer => setups[peer]?.settings), setup.settings)
  const { fallbacks } = toModelSetup({ folder, entry, setup })
  const run = (document: unknown) => runGenerator({ entry, peers, setup: { settings }, document })

  return {
    kind,
    setup,
    run,
    toSubjectOutcome: ({ name, document }) => toOutcome({ name: name ?? '', ...run(document), fallbacks })
  }
}

/** The states of one generator, or `null` for a generator that takes no site. */
export const scoreGenerator = async (
  generator: ListedGenerator,
  subjects: CaseSubject[]
): Promise<GeneratorCases | null> => {
  const runner = await toRunner(generator)

  return runner === null ? null : toGeneratorCases({ kind: runner.kind, subjects, run: runner.toSubjectOutcome })
}

/** The pin of a package in the root `deno.json`. */
export const readPin = async (name: string): Promise<string> => {
  const config: unknown = JSON.parse(await Deno.readTextFile(new URL('deno.json', ROOT)))
  const imports = isRecord(config) && isRecord(config.imports) ? config.imports : {}
  const pin = imports[name]

  return typeof pin === 'string' ? pin : ''
}

/** The record of each stock generator over each case of Full. */
const toRecord = async (): Promise<EdgeCaseRecord> => {
  const subjects = toCaseSubjects(DOCUMENTS)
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
    cases: subjects.map(({ id, version, kind, name }) => ({ id, version, kind, subject: name })),
    generators: Object.fromEntries(scored.flatMap(({ folder, cases }) => (cases === null ? [] : [[folder, cases]])))
  }
}

/** What the page needs of an entry of the edge case list. */
export type CaseText = {
  id: string
  /** The rule of `skmtc:edge-cases` that finds the case, or `null`. */
  rule: string | null
  title: string
}

const toCaseCell = ({ id, rule }: CaseText): string =>
  rule === null ? `\`${id}\`` : `[\`${id}\`](${REFERENCE}#${rule})`

type TableArgs = {
  kind: Kind
  record: EdgeCaseRecord
  texts: CaseText[]
}

/** The folders of the generators of a kind, in order. */
const toFolders = (kind: Kind, { generators }: EdgeCaseRecord): string[] =>
  Object.keys(generators)
    .filter(folder => generators[folder].kind === kind)
    .toSorted()

/** One row for each case of a kind, and one column for each generator of that kind. */
export const toTable = ({ kind, record, texts }: TableArgs): string[] => {
  const folders = toFolders(kind, record)
  const rows = record.cases
    .filter(recorded => recorded.kind === kind)
    .flatMap(({ id, version }) => {
      const text = texts.find(candidate => candidate.id === id)
      const cells = folders.map(folder => record.generators[folder].states[id] ?? '-')

      return text === undefined ? [] : [`| ${[toCaseCell(text), version, ...cells].join(' | ')} |`]
    })

  return [
    `| ${['Case', 'Version', ...folders.map(folder => folder.slice('gen-'.length))].join(' | ')} |`,
    `| ${['---', '---', ...folders.map(() => '---')].join(' | ')} |`,
    ...rows
  ]
}

/** The cases of one generator that are not rendered, each with its state and the buckets of a failed run. */
export const toGeneratorSection = (folder: string, { states, faults }: GeneratorCases): string[] => {
  const lines = Object.entries(states)
    .filter(([, state]) => state !== 'rendered')
    .map(([id, state]) => {
      const buckets = faults[id] ?? []

      return buckets.length === 0 ? `- \`${id}\`: ${state}` : `- \`${id}\`: ${state}: ${buckets.join('; ')}`
    })

  return [`### ${folder}`, '', ...(lines.length === 0 ? ['Each case is rendered.'] : lines), '']
}

/** The cases whose site is no schema and no operation. */
const toOtherCases = ({ cases }: EdgeCaseRecord, texts: CaseText[]): string[] =>
  cases
    .filter(({ kind }) => kind === null)
    .flatMap(({ id }) => {
      const text = texts.find(candidate => candidate.id === id)

      return text === undefined ? [] : [`- ${toCaseCell(text)}: ${text.title}`]
    })

/** The page, from the record and the edge case list. */
export const toPage = (record: EdgeCaseRecord, texts: CaseText[]): string => {
  const others = toOtherCases(record, texts)

  return [
    '# OpenAPI edge cases, by generator',
    '',
    '<!-- `deno task edge-cases --update` writes this page. Do not edit it. -->',
    '',
    'An edge case is a place in an OpenAPI document where the result of a run',
    'can surprise its author. This page shows what each stock generator writes',
    'for each edge case. The link of a case goes to its entry on the reference',
    'page, which says what Skmtc does with the case and why.',
    '',
    'Each case is one site of Cake Shop Full, the example API of Skmtc',
    'with one site for each edge case. Each generator runs over a document',
    'with only that site. The column "Version" is the OpenAPI version of the',
    'document.',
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
    'A state says what the generator wrote. It does not say that the code is',
    'the code you expect: read the entry of the case for what Skmtc does.',
    '',
    '## Model generators',
    '',
    'The subject of a case is the component schema that has the case.',
    '',
    ...toTable({ kind: 'model', record, texts }),
    '',
    '## Operation generators',
    '',
    'The subject of a case is the operation that has the case.',
    '',
    ...toTable({ kind: 'operation', record, texts }),
    '',
    ...(others.length === 0
      ? []
      : [
          '## Cases with no subject',
          '',
          'The site of each of these cases is no schema and no operation, so no',
          'generator takes it as a subject.',
          '',
          ...others,
          ''
        ]),
    '## Each generator',
    '',
    'The cases that a generator does not render.',
    '',
    ...Object.entries(record.generators)
      .toSorted(([left], [right]) => left.localeCompare(right))
      .flatMap(([folder, cases]) => toGeneratorSection(folder, cases))
  ].join('\n')
}

export const toRecordText = (record: unknown): string => `${JSON.stringify(record, null, 2)}\n`

/** The text of a file, or an empty text for a file that is not there. */
export const readText = async (file: URL): Promise<string> => {
  try {
    return await Deno.readTextFile(file)
  } catch (error) {
    if (error instanceof Deno.errors.NotFound) {
      return ''
    }

    throw error
  }
}

/** The address of the section of a generator on the page. */
export const toSectionLink = (folder: string): string =>
  `https://github.com/skmtc/skmtc-generators/blob/main/EDGE_CASES.md#${folder}`

/** The generators of the record whose README does not link to their section. One with no README has no link. */
const toMissingLinks = async ({ generators }: EdgeCaseRecord): Promise<string[]> => {
  const checked = await Promise.all(
    Object.keys(generators).map(async folder => ({
      folder,
      readme: await readText(new URL(`${folder}/README.md`, ROOT))
    }))
  )

  return checked
    .filter(({ folder, readme }) => readme !== '' && !readme.includes(toSectionLink(folder)))
    .map(({ folder }) => folder)
}

const main = async (args: string[]): Promise<number> => {
  const record = await toRecord()
  const page = toPage(record, edgeCases)

  if (args.includes('--update')) {
    await Deno.writeTextFile(RECORD_FILE, toRecordText(record))
    await Deno.writeTextFile(PAGE_FILE, page)

    return 0
  }

  if (args.includes('--check')) {
    const stale = [
      ...((await readText(RECORD_FILE)) === toRecordText(record) ? [] : ['.scripts/edge-cases.json']),
      ...((await readText(PAGE_FILE)) === page ? [] : ['EDGE_CASES.md'])
    ]

    const unlinked = await toMissingLinks(record)

    stale.forEach(file => console.error(`${file} is not what the generators write now.`))
    unlinked.forEach(folder => console.error(`${folder}/README.md has no link to ${toSectionLink(folder)}`))

    if (stale.length > 0) {
      console.error('\nRun `deno task edge-cases --update`, read the difference, and commit both files.')
    }

    return stale.length + unlinked.length > 0 ? 1 : 0
  }

  console.log(page)

  return 0
}

if (import.meta.main) {
  Deno.exit(await main(Deno.args))
}

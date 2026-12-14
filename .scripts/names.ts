/**
 * The table of generator by form: what each stock generator writes for each
 * form of Cake Shop Names.
 *
 * Cake Shop Names (`@skmtc/cake-shop`) is a valid document with the forms
 * that are hard to render, such as a property with the key `class`. Core
 * parses each form with no issue. A model form is a subject for a model
 * generator, and an operation form is a subject for an operation generator.
 * Each subject gets a document with only the schemas of its form, so a fault
 * names its form.
 *
 * `deno task names` prints the page. `--update` writes the record
 * (`names.json`) and the page (`NAMES.md`). `--check` fails when one of them
 * is not what the generators write now. The run needs no tool and no
 * document from outside the repository, so CI runs `--check`.
 */
import names31 from '@skmtc/cake-shop/names/3.1' with { type: 'json' }
import { type Form, forms } from '@skmtc/cake-shop/names/forms'
import {
  type CaseSubject,
  type GeneratorCases,
  type Kind,
  readPin,
  readText,
  scoreGenerator,
  toGeneratorSection,
  toRecordText
} from './edge-cases.ts'
import { toOperationDocument } from './scorecard-coverage.ts'
import { listGenerators } from './scorecard.ts'

const ROOT = new URL('../', import.meta.url)
const RECORD_FILE = new URL('./names.json', import.meta.url)
const PAGE_FILE = new URL('NAMES.md', ROOT)

/** The list of the forms, with what each has and why it needs care. */
const FORMS = 'https://github.com/skmtc/skmtc/blob/main/deno/cake-shop/names/forms.ts'
const README = 'https://github.com/skmtc/skmtc/blob/main/deno/cake-shop/names/README.md'

/** The OpenAPI version of the document that the subjects are from. */
const VERSION = '3.1'

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const toRecord = (value: unknown): Record<string, unknown> => (isRecord(value) ? value : {})

type FormDocumentArgs = {
  /** Cake Shop Names. */
  document: unknown
  form: Form
}

/** The component schemas of Names that a form declares. */
const toFormSchemas = ({ document, form }: FormDocumentArgs): Record<string, unknown> => {
  const schemas = toRecord(toRecord(toRecord(document).components).schemas)

  return Object.fromEntries(Object.keys(form.schemas ?? {}).map(name => [name, schemas[name]]))
}

/**
 * Names with only one form. A model form keeps its schemas and no path. An
 * operation form keeps its path and method, its schemas, and the components
 * that are no schema. The schemas of another form are not there: a model
 * with the name `Error` must not fail the run of another form.
 */
export const toFormDocument = ({ document, form }: FormDocumentArgs): unknown => {
  const schemas = toFormSchemas({ document, form })

  if (form.kind === 'model') {
    return { ...toRecord(document), tags: [], paths: {}, components: { schemas } }
  }

  const base = toRecord(toOperationDocument({ document, path: form.path, method: form.method }))

  return { ...base, components: { ...toRecord(base.components), schemas } }
}

/** One subject for each form. */
export const toFormSubjects = (document: unknown, list: Form[]): CaseSubject[] =>
  list.map(form => ({
    id: form.id,
    version: VERSION,
    kind: form.kind,
    name: form.kind === 'model' ? form.subject : `${form.method.toUpperCase()} ${form.path}`,
    document: toFormDocument({ document, form })
  }))

export type RecordedForm = {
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
  forms: RecordedForm[]
  generators: Record<string, GeneratorCases>
}

/** The record of each stock generator over each form of Names. */
const toNamesRecord = async (): Promise<NamesRecord> => {
  const subjects = toFormSubjects(names31, forms)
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
    forms: forms.map(form => ({
      id: form.id,
      kind: form.kind,
      subject: subjects.find(({ id }) => id === form.id)?.name ?? null
    })),
    generators: Object.fromEntries(scored.flatMap(({ folder, cases }) => (cases === null ? [] : [[folder, cases]])))
  }
}

/** The folders of the generators of a kind, in order. */
const toFolders = (kind: Kind, { generators }: NamesRecord): string[] =>
  Object.keys(generators)
    .filter(folder => generators[folder].kind === kind)
    .toSorted()

/** One row for each form of a kind, and one column for each generator of that kind. */
export const toFormTable = (kind: Kind, record: NamesRecord): string[] => {
  const folders = toFolders(kind, record)
  const rows = record.forms
    .filter(form => form.kind === kind)
    .map(({ id }) => {
      const cells = folders.map(folder => record.generators[folder].states[id] ?? '-')

      return `| ${[`\`${id}\``, ...cells].join(' | ')} |`
    })

  return [
    `| ${['Form', ...folders.map(folder => folder.slice('gen-'.length))].join(' | ')} |`,
    `| ${['---', ...folders.map(() => '---')].join(' | ')} |`,
    ...rows
  ]
}

/** The number of forms in each state, for each generator of a kind. */
export const toCountTable = (kind: Kind, record: NamesRecord): string[] => {
  const states = ['rendered', 'fallback', 'no file', 'failed', 'skipped']
  const rows = toFolders(kind, record).map(folder => {
    const values = Object.values(record.generators[folder].states)
    const counts = states.map(state => values.filter(value => value === state).length)

    return `| ${[folder, ...counts].join(' | ')} |`
  })

  return [`| ${['Generator', ...states].join(' | ')} |`, `| ${['---', ...states.map(() => '---')].join(' | ')} |`, ...rows]
}

/** The page, from the record and the forms. */
export const toNamesPage = (record: NamesRecord, list: Form[]): string =>
  [
    '# Forms that are hard to render, by generator',
    '',
    '<!-- `deno task names --update` writes this page. Do not edit it. -->',
    '',
    'A form is a part of a valid OpenAPI document that is hard to write as',
    'code: a property with the key `class`, two keys that give one name, a',
    'component that is a string, a date-time in a path. Skmtc parses each form',
    'with no issue. This page shows what each stock generator writes for it.',
    '',
    `Each form is one entry of [Cake Shop Names](${README}), a document of`,
    `Skmtc with each form once. [The list of forms](${FORMS}) says what each`,
    'form has and why it needs care. Each generator runs over a document with',
    `only that form, in OpenAPI ${VERSION}.`,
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
    'code for a form with no type, such as the empty schema.',
    '',
    '## Model generators',
    '',
    'The subject of a form is one component schema of it.',
    '',
    ...toCountTable('model', record),
    '',
    ...toFormTable('model', record),
    '',
    '## Operation generators',
    '',
    'The subject of a form is its operation.',
    '',
    ...toCountTable('operation', record),
    '',
    ...toFormTable('operation', record),
    '',
    '## Each form',
    '',
    ...list.map(({ id, title }) => `- \`${id}\`: ${title}`),
    '',
    '## Each generator',
    '',
    'The forms that a generator does not render.',
    '',
    ...Object.entries(record.generators)
      .toSorted(([left], [right]) => left.localeCompare(right))
      .flatMap(([folder, cases]) => toGeneratorSection(folder, cases))
  ].join('\n')

const main = async (args: string[]): Promise<number> => {
  const record = await toNamesRecord()
  const page = toNamesPage(record, forms)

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

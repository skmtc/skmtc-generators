import * as v from 'valibot'
import { nothing } from '@skmtc/core/Nothing'
import { setting } from '@skmtc/core/setting'
import { moduleSelect } from '@skmtc/core/ModuleSelect'

// The cell-formatter binding CONTRACT: a candidate fits when it accepts the
// cell's (normalized) value — display components, NOT the form's lens inputs.
// Declared on the moduleSelect; the editor's matcher inlines it to narrow
// candidates via `typeof Candidate extends FormatterModule<FieldType>`.
export const formatterModuleType = `type Primitive = string | number | boolean | bigint | symbol | null | undefined | Date
type Normalize<T> = [T] extends [Primitive]
  ? NonNullable<T>
  : T extends ReadonlyArray<infer U>
    ? Array<Normalize<U>>
    : { [K in keyof T]?: Normalize<NonNullable<T[K]>> }

export type FormatterModule<F> = (props: { value: Normalize<F> }) => unknown`

// A text above the table. An empty text is the same as no setting: the table
// has no title or description.
// The description is on the text and not on the pipe: the JSON Schema of the
// config has no description that comes after a transformation.
const shownText = (description: string) =>
  v.pipe(
    setting(v.pipe(v.string(), v.description(description))),
    v.transform(text => text.map(value => (value === '' ? nothing : value)))
  )

// Per-column override, one binding unit: `schemaPath` identifies the
// response-item property the column maps to (the accessor path is the
// column's identity — no separate `id`), and the optional `module` points
// the cell at a consumer-side renderer. With no `module`, the cell renders
// the raw value.
export const tableColumnItem = v.object({
  moduleSelect: v.pipe(
    moduleSelect(formatterModuleType),
    v.title('Formatter'),
    v.description(
      '`schemaPath` is the path to the property of the row that the column shows. `module` is an optional component of yours that renders the cell, with the value of the cell as its `value` prop. Without `module`, the cell shows the value as it is.'
    )
  ),
  // An empty label is a value: a column of actions has an empty header.
  label: v.pipe(
    v.string(),
    v.description(
      'Required. The text of the column header. An empty text gives an empty header, for example for a column of actions.'
    )
  )
})

export type ColumnSchema = v.InferOutput<typeof tableColumnItem>

export const tablePropertiesSchema = setting(
  v.pipe(
    v.object({
      title: shownText(
        'The title above the table. The default, and an empty text, give a table with no title.'
      ),
      description: shownText(
        'The text below the title of the table. The default, and an empty text, give a table with no such text.'
      ),
      columns: setting(
        v.pipe(
          v.array(tableColumnItem),
          v.description(
            'The columns of the table, in the sequence in which the table shows them. The default is a table with no columns.'
          )
        )
      )
    }),
    v.description(
      'The title, the description and the columns of the table of this operation. The default is a table with no title, no description and no columns.'
    )
  )
)

// The subject-scoped leaf — the per-operation table override.
export const tableSchema = setting(
  v.object({
    table: tablePropertiesSchema
  })
)

// The three-scope enrichment umbrella. This generator only consumes the
// subject scope; `generator` / `stack` are unused (declared `v.undefined()`).
export const enrichmentSchema = v.object({
  subject: tableSchema,
  generator: v.undefined(),
  stack: v.undefined()
})

export type EnrichmentSchema = v.InferOutput<typeof enrichmentSchema>

export const toEnrichmentSchema = () => enrichmentSchema

// A schemaPath may lead with a target token (the editor writes target-first
// paths); the property segments follow it.
const PATH_TARGETS = ['RequestBody', 'SuccessResponse', 'Model']
export const toProperties = (schemaPath: string[]): string[] =>
  schemaPath.length > 0 && PATH_TARGETS.includes(schemaPath[0])
    ? schemaPath.slice(1)
    : schemaPath


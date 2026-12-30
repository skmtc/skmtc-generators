import * as v from 'valibot'
import { nothing } from '@skmtc/core/Nothing'
import { setting } from '@skmtc/core/setting'
import { lensInputModuleType, moduleSelect } from '@skmtc/core/ModuleSelect'

// A text that the form shows. An empty text is the same as no setting: the form
// has no title or description, and the button has its default text.
const shownText = v.pipe(
  setting(v.string()),
  v.transform(text => text.map(value => (value === '' ? nothing : value)))
)

// Per-field override carried by the form's `fields[]` enrichment.
// `moduleSelect` is the field binding, one unit: `schemaPath` identifies the
// request-body property the entry maps to (the join key — no separate `id`),
// and the optional `module` points the field at a consumer component bound to
// the field's lens; the declared module type (`lensInputModuleType`) is what
// the editor's matcher verifies candidates against. `references` opts the
// field into the operation-reference protocol — see gen-shadcn-select.
export const formFieldItem = v.object({
  moduleSelect: v.pipe(moduleSelect(lensInputModuleType), v.title('Input')),
  // An empty label is a value: the field has no label.
  label: setting(v.string()),
  placeholder: setting(v.string()),
  references: setting(v.string())
})

export type FieldSchema = v.InferOutput<typeof formFieldItem>

// The subject-scoped leaf — the per-operation form override.
export const formSchema = setting(
  v.object({
    title: shownText,
    description: shownText,
    submitLabel: shownText,
    fields: setting(v.array(formFieldItem))
  })
)

// The three-scope enrichment umbrella. This generator only consumes the
// subject scope; `generator` / `stack` are unused (declared `v.undefined()`).
export const enrichmentSchema = v.object({
  subject: formSchema,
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


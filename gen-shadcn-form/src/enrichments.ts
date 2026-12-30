import * as v from 'valibot'
import { nothing } from '@skmtc/core/Nothing'
import { setting } from '@skmtc/core/setting'
import { lensInputModuleType, moduleSelect } from '@skmtc/core/ModuleSelect'

// A text that the form shows. An empty text is the same as no setting: the form
// has no title or description, and the button has its default text.
// The description is on the text and not on the pipe: the JSON Schema of the
// config has no description that comes after a transformation.
const shownText = (description: string) =>
  v.pipe(
    setting(v.pipe(v.string(), v.description(description))),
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
  moduleSelect: v.pipe(
    moduleSelect(lensInputModuleType),
    v.title('Input'),
    v.description(
      '`schemaPath` names the top-level property of the request body whose field this item changes. `module` is an optional component of yours that replaces the default input, with the field as its `lens` prop. A component of yours does not get the label.'
    )
  ),
  // An empty label is a value: the field has no label.
  label: setting(
    v.pipe(
      v.string(),
      v.description(
        'The label of the field. An empty text gives a field with no label. The default is the `x-label` of the property. A property with no `x-label` shows its name, and an object shows no label.'
      )
    )
  ),
  placeholder: setting(
    v.pipe(
      v.string(),
      v.description('The generator accepts this setting and does not use it in the generated code.')
    )
  ),
  references: setting(
    v.pipe(
      v.string(),
      v.description('The generator accepts this setting and does not use it in the generated code.')
    )
  )
})

export type FieldSchema = v.InferOutput<typeof formFieldItem>

// The subject-scoped leaf — the per-operation form override.
export const formSchema = setting(
  v.object({
    title: shownText(
      'The title above the form. The default, and an empty text, give a form with no title.'
    ),
    description: shownText(
      'The text below the title of the form. The default, and an empty text, give a form with no such text.'
    ),
    submitLabel: shownText(
      'The text of the submit button. The default, and an empty text, give `Submit`.'
    ),
    fields: setting(
      v.pipe(
        v.array(formFieldItem),
        v.description(
          'Changes to the fields of the form. Each item changes the field of one top-level property of the request body. A property with no item keeps its default field.'
        )
      )
    )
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


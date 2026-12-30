import { List } from '@skmtc/core/List'
import { Maybe } from '@skmtc/core/Nothing'
import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/oasOperationTypes'
import { SnippetBase } from '@skmtc/core/SnippetBase'
import invariant from 'tiny-invariant'
import { schemaToField, getLabel } from './schemaToField.ts'
import { openModel } from './openModels.ts'
import { toProperties, type EnrichmentSchema } from './enrichments.ts'

export class FormFields extends SnippetBase {
  fields: Maybe<List>
  /** The top-level properties that have a field. */
  keptNames: string[] = []
  /** The top-level properties that have none, as each repeats a model. */
  cutNames: string[] = []
  constructor({ context, operation, settings }: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super({ context })

    // Per-field overrides from the subject enrichment, keyed by the leading
    // property of the binding's schemaPath. Carries the consumer-assigned
    // component + `label`.
    const overrides = new Map(
      settings.enrichments.subject.map(({ fields }) => fields).valueOr([]).map(field => [
        toProperties(field.moduleSelect.schemaPath)[0],
        field
      ])
    )

    this.fields = operation.toRequestBodySchema().map(parentSchema => {
      const resolved = parentSchema.resolve()

      invariant(resolved.type === 'object', 'Operation must have a body with type object')

      const openModels = openModel({ schema: parentSchema, openModels: new Set() })

      return new List(Object.entries(resolved.properties).map(([name, schema]) => {
        const override = overrides.get(name)
        const label = Maybe.fromUndefined(override).map(({ label }) => label).or(getLabel({ schema, name }))

        const field = schemaToField({
          context,
          name,
          propertyName: name,
          schema,
          topLevelSchema: parentSchema,
          openModels,
          // An empty label leaves the prop out.
          skipLabel: label.map(text => text === '').valueOr(false),
          destinationPath: settings.exportPath,
          label,
          isRequired: resolved.required.includes(name),
          input: override?.moduleSelect.module
        })

        const names = field.isNothing() ? this.cutNames : this.keptNames
        names.push(name)

        return field
      }), '\n')
    })
  }

  override toString() {
    return `${this.fields}`
  }
}

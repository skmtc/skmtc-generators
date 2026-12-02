import { List, type ListLines } from '@skmtc/lang-typescript'
import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/oasOperationTypes'
import type { Stringable } from '@skmtc/core/Stringable'
import { SnippetBase } from '@skmtc/core/SnippetBase'
import invariant from 'tiny-invariant'
import { schemaToField, getLabel } from './schemaToField.ts'
import { openModel } from './openModels.ts'
import { toProperties, type EnrichmentSchema } from './enrichments.ts'

export class FormFields extends SnippetBase {
  fields: ListLines<Stringable> | undefined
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
      (settings.enrichments.subject?.fields ?? []).map(field => [
        toProperties(field.moduleSelect.schemaPath)[0],
        field
      ])
    )

    this.fields = operation.toRequestBody(({ schema: parentSchema }) => {
      const resolved = parentSchema.resolve()

      invariant(resolved.type === 'object', 'Operation must have a body with type object')

      const openModels = openModel({ schema: parentSchema, openModels: new Set() })

      return List.fromEntries(resolved.properties ?? {}).toLines(([name, schema]) => {
        const override = overrides.get(name)
        const field = schemaToField({
          context,
          name,
          schema,
          topLevelSchema: parentSchema,
          openModels,
          skipLabel: false,
          destinationPath: settings.exportPath,
          label: override?.label ?? getLabel({ schema, name }),
          isRequired: Boolean(resolved.required?.includes(name)),
          input: override?.moduleSelect.module
        })

        const names = field === undefined ? this.cutNames : this.keptNames
        names.push(name)

        return field
      })
    })
  }

  override toString() {
    return `${this.fields}`
  }
}

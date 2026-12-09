import type { ContentSettings } from '@skmtc/core/ContentSettings'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { RefParts } from '@skmtc/core/refFns'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { createVariable, toTsIdentifier } from '@skmtc/lang-typescript'
import { toEffectValue, toEffectValueImpl } from './Effect.ts'
import { BARREL_PATH, EffectBase } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import type { EffectSchemaOptions } from './options.ts'

type ConstructorArgs = {
  context: GenerateContextType
  destinationPath: string
  ref: RefParts
  settings: ContentSettings<EnrichmentSchema>
  /** The caller's options — the coerced reading, or none for JSON. */
  options?: EffectSchemaOptions
}

export class EffectProjection extends EffectBase {
  value: TypeSystemValue

  constructor(
    { context, ref, settings, destinationPath, options }:
      ConstructorArgs,
  ) {
    super({ context, ref, settings, options })

    const schema = context.resolveSchemaRefOnce(ref)

    // The coerced reading is asked for by the caller (see options.ts); the
    // router threads it to every leaf, and a ref on the way passes it on.
    const coerce = this.options?.coerce ?? false

    this.value = toEffectValueImpl({
      schema,
      required: true,
      destinationPath,
      context,
      coerce,
    })

    // A recursive schema needs no annotation on the export: Effect's
    // idiom types the `Schema.suspend` callback instead (see EffectRef),
    // which leaves the exported schema fully typed.

    // Every schema re-exports itself into one barrel beside it. Registered
    // here rather than in the entry so a schema reached only through a
    // peer (a component an endpoint references, a normalized response, a
    // coerced twin) is in the barrel too — a project scoped with `include`
    // may never run the entry for it.
    this.registerInto(
      BARREL_PATH,
      {
        reExports: {
          [settings.exportPath]: [toTsIdentifier(settings.identifier)],
        },
      },
    )
  }

  // These two statics make the projection consumable by PEER generators
  // via insertNormalizedModel — keep them. For a schema with no `$ref`, core
  // passes no options, so `coerce` is off here whatever the call said
  // (options.ts).
  static schemaToValueFn = (...args: Parameters<typeof toEffectValue>) => {
    return toEffectValue(...args)
  }

  static createIdentifier = createVariable

  override toString(): string {
    return `${this.value}`
  }
}

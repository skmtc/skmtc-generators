import type { ContentSettings } from '@skmtc/core/ContentSettings'
import type { GenerateContextType } from '@skmtc/core/generate'
import { Maybe } from '@skmtc/core/Nothing'
import type { RefParts } from '@skmtc/core/refFns'
import type { Stringable } from '@skmtc/core/Stringable'
import type { BloodAttribute } from '@skmtc/lang-blood/BloodAttribute'
import { isBloodAttributed, isBloodImplemented } from '@skmtc/lang-blood/BloodDefinition'
import type { BloodTraitImpl } from '@skmtc/lang-blood/BloodTraitImpl'
import { BloodJsonBase } from './base.ts'
import { toBloodJsonDeclaration } from './BloodJson.ts'
import { BloodJsonWrapper } from './BloodJsonWrapper.ts'
import type { EnrichmentSchema } from './enrichments.ts'

type ConstructorArgs = {
  context: GenerateContextType
  destinationPath: string
  ref: RefParts
  settings: ContentSettings<EnrichmentSchema>
}

/**
 * One model: the declaration of one schema, in a file of its own.
 *
 * A struct, an enum of strings and a union are a declaration, and have the
 * attributes of one. Every other schema is a type, and a struct holds it.
 */
export class BloodJsonProjection extends BloodJsonBase {
  value: Stringable
  // What stands above and after the declaration: Blood's definition reads
  // these three here.
  description: string | undefined
  attributes: BloodAttribute[]
  implementations: BloodTraitImpl[]

  constructor({ context, ref, settings, destinationPath }: ConstructorArgs) {
    super({ context, ref, settings })

    const schema = context.resolveSchemaRefOnce(ref)

    // A `$ref` holds the description beside it as plain text.
    this.description = (schema.isRef()
      ? Maybe.fromUndefined(schema.description)
      : schema.description).valueOr(undefined)

    const declared = toBloodJsonDeclaration({ context, destinationPath, schema, required: true })
    const value = isBloodAttributed(declared)
      ? declared
      : new BloodJsonWrapper({ context, value: declared })

    this.value = value
    this.attributes = value.attributes
    this.implementations = isBloodImplemented(value) ? value.implementations : []
  }

  override toString(): string {
    return `${this.value}`
  }
}

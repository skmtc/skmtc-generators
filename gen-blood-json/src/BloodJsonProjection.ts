import type { ContentSettings } from '@skmtc/core/ContentSettings'
import type { GenerateContextType } from '@skmtc/core/generate'
import { isEmpty } from '@skmtc/core/isEmpty'
import { Maybe } from '@skmtc/core/Nothing'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { RefParts } from '@skmtc/core/refFns'
import type { BloodAttribute } from '@skmtc/lang-blood/BloodAttribute'
import { isBloodImplemented } from '@skmtc/lang-blood/BloodDefinition'
import type { BloodTraitImpl } from '@skmtc/lang-blood/BloodTraitImpl'
import { BloodJsonBase } from './base.ts'
import { BloodJsonEnum } from './BloodJsonEnum.ts'
import { BloodJsonStruct } from './BloodJsonStruct.ts'
import { BloodJsonUnion } from './BloodJsonUnion.ts'
import { BloodJsonWrapper } from './BloodJsonWrapper.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { StringEnum } from './StringEnum.ts'

type BloodJsonDeclaration = BloodJsonStruct | BloodJsonEnum | BloodJsonUnion | BloodJsonWrapper

type ToDeclarationArgs = {
  context: GenerateContextType
  destinationPath: string
  schema: OasSchema | OasRef<'schema'>
}

/**
 * The router for the declaration of a model. An object with properties, a
 * string with an `enum` and a union have a declaration of their own. Every
 * other schema is one value, in a struct that holds it.
 */
const toDeclaration = (
  { context, destinationPath, schema }: ToDeclarationArgs,
): BloodJsonDeclaration => {
  switch (schema.type) {
    case 'object':
      return isEmpty(schema.properties)
        ? new BloodJsonWrapper({ context, destinationPath, schema })
        : new BloodJsonStruct({ context, destinationPath, schema })
    case 'string':
      return new StringEnum(schema).isDeclared
        ? new BloodJsonEnum({ context, schema })
        : new BloodJsonWrapper({ context, destinationPath, schema })
    case 'union':
      return new BloodJsonUnion({ context, destinationPath, schema })
    default:
      return new BloodJsonWrapper({ context, destinationPath, schema })
  }
}

type ConstructorArgs = {
  context: GenerateContextType
  destinationPath: string
  ref: RefParts
  settings: ContentSettings<EnrichmentSchema>
}

/** One model: the declaration of one schema, in a file of its own. */
export class BloodJsonProjection extends BloodJsonBase {
  value: BloodJsonDeclaration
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

    this.value = toDeclaration({ context, destinationPath, schema })
    this.attributes = this.value.attributes
    this.implementations = isBloodImplemented(this.value) ? this.value.implementations : []
  }

  override toString(): string {
    return `${this.value}`
  }
}

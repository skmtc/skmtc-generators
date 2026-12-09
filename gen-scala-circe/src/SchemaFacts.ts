import { isEmpty } from '@skmtc/core/isEmpty'
import type { OasObject } from '@skmtc/core/OasObject'
import type { OasRef } from '@skmtc/core/OasRef'
import { OasString } from '@skmtc/core/OasString'
import type { OasUnion } from '@skmtc/core/OasUnion'

/**
 * What an object schema says about its properties. An object with
 * properties is a case class, and one with none is a map. A case class
 * whose schema has `additionalProperties` (a schema, or `true`) also holds
 * a map of the keys that it has no property for.
 */
export class ObjectProperties {
  hasProperties: boolean
  hasMap: boolean

  constructor(objectSchema: OasObject) {
    // `properties` is `null` on a nullable object with a `null` default.
    this.hasProperties = !isEmpty(objectSchema.properties ?? {})

    this.hasMap = objectSchema.additionalProperties !== undefined &&
      objectSchema.additionalProperties !== false
  }
}

/**
 * What a union says about its members. A union is tagged when the engine
 * can tell its members apart by the discriminator
 * (`OasUnion.isDiscriminable`) and each member is a `$ref`: a case of the
 * enum then holds a model. Any other union is `Json`.
 */
export class UnionMembers {
  refs: OasRef<'schema'>[]
  isTagged: boolean

  constructor(unionSchema: OasUnion) {
    this.refs = unionSchema.members.filter((member): member is OasRef<'schema'> => member.isRef())

    this.isTagged = this.refs.length === unionSchema.members.length &&
      unionSchema.isDiscriminable()
  }
}

/**
 * The values of the discriminator that a member of a tagged union has:
 * the `enum` of the property that the discriminator names. The engine
 * says that a tagged union has them (`OasUnion.isDiscriminable`).
 */
export class DiscriminatorValues {
  values: string[]

  constructor(member: OasRef<'schema'>, propertyName: string) {
    const target = member.resolve()
    const property = 'properties' in target ? target.properties?.[propertyName] : undefined
    const schema = property !== undefined && 'resolve' in property ? property.resolve() : property

    this.values = schema instanceof OasString ? new EnumValues(schema).values : []
  }
}

/**
 * The values of a string schema's `enum`. A string with values is an
 * enum, and one with none is a `String` or the type of its format.
 */
export class EnumValues {
  values: string[]
  hasValues: boolean

  constructor(stringSchema: OasString) {
    // `null` is a member of an OpenAPI 3.1 enum. It is not a value of the enum.
    this.values = stringSchema.enums
      .map((values: (string | null)[]) => values.filter((value) => value !== null))
      .valueOr([])
    this.hasValues = this.values.length > 0
  }
}

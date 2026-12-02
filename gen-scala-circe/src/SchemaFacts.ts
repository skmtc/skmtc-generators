import { isEmpty } from '@skmtc/core/isEmpty'
import type { OasObject } from '@skmtc/core/OasObject'
import type { OasString } from '@skmtc/core/OasString'

/**
 * What an object schema says about its properties. An object with
 * properties is a case class, and one with none is a map.
 */
export class ObjectProperties {
  hasProperties: boolean

  constructor(objectSchema: OasObject) {
    // `properties` is `null` on a nullable object with a `null` default.
    this.hasProperties = !isEmpty(objectSchema.properties ?? {})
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
    this.values = (stringSchema.enums ?? []).filter((value) => value !== null)
    this.hasValues = this.values.length > 0
  }
}

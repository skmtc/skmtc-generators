import { isEmpty } from '@skmtc/core/isEmpty'
import type { OasObject } from '@skmtc/core/OasObject'

/**
 * What the document says about the form of an object: with properties it
 * is a struct, and with none it is a map of its `additionalProperties`.
 */
export class ObjectShape {
  isStruct: boolean

  constructor(objectSchema: OasObject) {
    this.isStruct = !isEmpty(objectSchema.properties)
  }
}

import type { Stringable } from '@skmtc/core/dsl'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasArray } from '@skmtc/core/oas'
import { RubySnippet } from '@skmtc/lang-ruby/RubySnippet'
import { ITEM, type RubyDataSubject } from './base.ts'
import { toRubyDataValue } from './RubyData.ts'
import {
  RubyDataElements,
  RubyDataNil,
  RubyDataPresence,
  type RubyDataValue,
} from './RubyDataConversion.ts'

type RubyDataArrayArgs = {
  context: GenerateContextType
  destinationPath: string
  schema: OasArray
  modifiers: Modifiers
  generatorKey: GeneratorKey
  subject: RubyDataSubject
}

/**
 * An array: `Array<Pet>`. An array of values that have two forms changes
 * each one: `items.map { |item| Pet.from_hash(item) }`.
 */
export class RubyDataArray extends RubySnippet {
  type = 'array' as const
  items: RubyDataValue
  modifiers: Modifiers
  nil: RubyDataNil
  decode: Stringable
  encode: Stringable
  converts: boolean

  constructor(
    { context, generatorKey, destinationPath, schema, modifiers, subject }:
      RubyDataArrayArgs,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.modifiers = modifiers

    const presence = new RubyDataPresence(modifiers)

    this.nil = new RubyDataNil(presence)

    this.items = toRubyDataValue({
      context,
      destinationPath,
      schema: schema.items,
      required: true,
      subject: ITEM,
    })

    const elements = new RubyDataElements({
      subject,
      presence,
      method: 'map',
      elementSubject: ITEM,
      element: this.items,
    })

    this.decode = elements.decode
    this.encode = elements.encode
    this.converts = elements.converts
  }

  override toString(): string {
    return `Array<${this.items}>${this.nil}`
  }
}

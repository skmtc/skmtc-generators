import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasArray } from '@skmtc/core/OasArray'
import type { Stringable } from '@skmtc/core/Stringable'
import { RubyArray } from '@skmtc/lang-ruby/RubyArray'
import { RubySnippet } from '@skmtc/lang-ruby/RubySnippet'
import { RubyYardArray, RubyYardNilable } from '@skmtc/lang-ruby/RubyYard'
import { ITEM, type RubyDataSubject } from './base.ts'
import { toRubyDataValue } from './RubyData.ts'
import type { RubyDataNest } from './RubyDataClass.ts'
import {
  RubyDataElements,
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
  nest: RubyDataNest | undefined
}

/**
 * An array: `Array<Pet>`. An array of values that have two forms changes
 * each one: `items.map { |item| Pet.from_hash(item) }`.
 */
export class RubyDataArray extends RubySnippet {
  type = 'array' as const
  items: RubyDataValue
  modifiers: Modifiers
  yard: RubyYardNilable
  decode: Stringable
  encode: Stringable
  converts: boolean

  constructor(
    {
      context,
      generatorKey,
      destinationPath,
      schema,
      modifiers,
      subject,
      nest,
    }: RubyDataArrayArgs,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.modifiers = modifiers

    const presence = new RubyDataPresence(modifiers)

    this.items = toRubyDataValue({
      context,
      destinationPath,
      schema: schema.items,
      required: true,
      subject: ITEM,
      nest,
    })

    this.yard = new RubyYardNilable({
      type: new RubyYardArray(this.items),
      nilable: presence.nilable,
    })

    const elements = new RubyDataElements({
      subject,
      presence,
      method: 'map',
      elementSubject: ITEM,
      element: this.items,
      empty: new RubyArray([]),
    })

    this.decode = elements.decode
    this.encode = elements.encode
    this.converts = elements.converts
  }

  override toString(): string {
    return `${this.yard}`
  }
}

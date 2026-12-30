import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import { Present } from '@skmtc/core/Nothing'
import type { OasArray } from '@skmtc/core/OasArray'
import type { Stringable } from '@skmtc/core/Stringable'
import { RubyArray } from '@skmtc/lang-ruby/RubyArray'
import { RubySnippet } from '@skmtc/lang-ruby/RubySnippet'
import { RubyYardArray, RubyYardNilable } from '@skmtc/lang-ruby/RubyYard'
import { ITEM, type RubyDataSubject } from './base.ts'
import { toRubyDataValue } from './RubyData.ts'
import {
  RubyDataElements,
  RubyDataPresence,
  type RubyDataValue,
} from './RubyDataConversion.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type RubyDataArrayArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  schema: OasArray
  modifiers: Modifiers
  generatorKey: GeneratorKey
  subject: RubyDataSubject
  /** The pointer of each component that is written in place on the way to the schema. */
  inPlace: readonly string[]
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
      inPlace,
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
      inPlace,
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
      empty: new Present(new RubyArray([])),
    })

    this.decode = elements.decode
    this.encode = elements.encode
    this.converts = elements.converts
  }

  override toString(): string {
    return `${this.yard}`
  }
}

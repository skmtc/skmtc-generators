import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import { Present } from '@skmtc/core/Nothing'
import type { OasObject } from '@skmtc/core/OasObject'
import type { Stringable } from '@skmtc/core/Stringable'
import { RubyHash } from '@skmtc/lang-ruby/RubyHash'
import { RubySnippet } from '@skmtc/lang-ruby/RubySnippet'
import { RubyYardHash, RubyYardNilable } from '@skmtc/lang-ruby/RubyYard'
import { type RubyDataSubject, VALUE } from './base.ts'
import { toRubyDataValue } from './RubyData.ts'
import {
  RubyDataElements,
  RubyDataPresence,
  type RubyDataValue,
} from './RubyDataConversion.ts'
import { RubyDataUnknown } from './RubyDataScalars.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type RubyDataObjectArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  objectSchema: OasObject
  modifiers: Modifiers
  generatorKey: GeneratorKey
  subject: RubyDataSubject
  /** The pointer of each component that is written in place on the way to the schema. */
  inPlace: readonly string[]
}

/**
 * An object with no property where a value is written: a hash with string
 * keys. `Hash{String => Integer}` for an object with
 * `additionalProperties`, and `Hash{String => Object}` for one that says
 * nothing about its values. A reference to a map reaches it, because Ruby
 * has no declaration for a map.
 *
 * An object with properties never arrives here: the parser makes it a
 * component, and its position has a `$ref`.
 */
export class RubyDataObject extends RubySnippet {
  type = 'object' as const
  modifiers: Modifiers
  values: RubyDataValue
  yard: RubyYardNilable
  decode: Stringable
  encode: Stringable
  converts: boolean

  constructor(
    {
      context,
      generatorKey,
      destinationPath,
      objectSchema,
      modifiers,
      subject,
      inPlace,
    }: RubyDataObjectArgs,
  ) {
    super({
      context,
      generatorKey,
      stackTrail: objectSchema.stackTrail.clone(),
    })

    this.modifiers = modifiers

    const presence = new RubyDataPresence(modifiers)

    this.values = objectSchema
      .additionalProperties
      .map((schema): RubyDataValue =>
        toRubyDataValue({
          context,
          destinationPath,
          schema,
          required: true,
          subject: VALUE,
          inPlace,
        })
      )
      .valueOrElse(() =>
        new RubyDataUnknown({
          context,
          generatorKey,
          modifiers: { required: true, nullable: false },
          subject: VALUE,
        })
      )

    this.yard = new RubyYardNilable({
      type: new RubyYardHash(this.values),
      nilable: presence.nilable,
    })

    const elements = new RubyDataElements({
      subject,
      presence,
      method: 'transform_values',
      elementSubject: VALUE,
      element: this.values,
      empty: new Present(new RubyHash([])),
    })

    this.decode = elements.decode
    this.encode = elements.encode
    this.converts = elements.converts
  }

  override toString(): string {
    return `${this.yard}`
  }
}

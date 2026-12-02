import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasDiscriminator, OasRef, OasSchema } from '@skmtc/core/oas'
import { ErlangSnippet } from '@skmtc/lang-erlang/ErlangSnippet'
import { JSON_VALUE } from './base.ts'

type ErlangJsonUnionArgs = {
  context: GenerateContextType
  schema?: OasSchema | OasRef<'schema'>
  discriminator?: OasDiscriminator
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

/**
 * A `oneOf` or an `anyOf`: `json:decode_value()`, the value as
 * `json:decode/1` gave it.
 *
 * The JSON does not say which member a value is, so nothing can read it
 * into the type of one member. The caller knows which member it expects,
 * and reads the value with the `from_json/1` of that member's module.
 * `json:encode/1` writes the value back as it is.
 *
 * `null` is a value of `json:decode_value()`. The members are not
 * rendered: the type does not name them.
 */
export class ErlangJsonUnion extends ErlangSnippet {
  type = 'union' as const
  // The two fields of the TypeSystemUnion contract that peers read.
  members: never[] = []
  discriminator: string | undefined
  modifiers: Modifiers

  constructor(
    { context, generatorKey, discriminator, modifiers, schema }:
      ErlangJsonUnionArgs,
  ) {
    super({ context, generatorKey, stackTrail: schema?.stackTrail.clone() })

    this.discriminator = discriminator?.propertyName
    this.modifiers = modifiers
  }

  override toString(): string {
    return JSON_VALUE
  }
}

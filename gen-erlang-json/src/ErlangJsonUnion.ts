import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasUnion } from '@skmtc/core/OasUnion'
import type { Stringable } from '@skmtc/core/Stringable'
import { ErlangList } from '@skmtc/lang-erlang/ErlangList'
import { ErlangRemoteType } from '@skmtc/lang-erlang/ErlangRemoteType'
import { ErlangSnippet } from '@skmtc/lang-erlang/ErlangSnippet'
import { type ErlangJsonValue, toErlangJsonValue } from './ErlangJson.ts'
import { ErlangJsonNull } from './ErlangJsonNullable.ts'
import { ErlangJsonPass } from './ErlangJsonScalars.ts'

type ErlangJsonUnionArgs = {
  context: GenerateContextType
  destinationPath: string
  schema: OasUnion
  modifiers: Modifiers
  generatorKey: GeneratorKey
  /** The variable that holds the JSON value. */
  subject: Stringable
  depth: number
}

/**
 * A `oneOf` or an `anyOf`. The value is read as `json:decode/1` gave it:
 * the JSON does not say which member a value is.
 *
 * - When each member is the same value in JSON and in Erlang (a binary, a
 *   number, a list of them), the type is the union of the members:
 *   `binary() | integer()`.
 * - When a member has a model or an enum, the value is not read into the
 *   type of that member, so the type is `json:decode_value()`. The caller
 *   knows which member it expects, and reads the value with the
 *   `from_json/1` of that member's module.
 *
 * `json:encode/1` writes the value back as it is.
 */
export class ErlangJsonUnion extends ErlangSnippet {
  type = 'union' as const
  // The two fields of the TypeSystemUnion contract that peers read.
  members: ErlangJsonValue[]
  discriminator: string | undefined
  modifiers: Modifiers
  value: ErlangList<ErlangJsonValue> | ErlangRemoteType
  null: ErlangJsonNull
  decoder: ErlangJsonPass

  constructor(
    {
      context,
      destinationPath,
      generatorKey,
      modifiers,
      schema,
      subject,
      depth,
    }: ErlangJsonUnionArgs,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.discriminator = schema.discriminator?.propertyName
    this.modifiers = modifiers

    this.members = schema.members.map((member) =>
      toErlangJsonValue({
        context,
        destinationPath,
        schema: member,
        required: true,
        subject,
        depth,
      })
    )

    this.value = this.members.every((member) => member.decoder.identity)
      ? ErlangList.toUnion(this.members)
      : new ErlangRemoteType({ module: 'json', name: 'decode_value' })

    this.null = new ErlangJsonNull(modifiers)
    this.decoder = new ErlangJsonPass(subject)
  }

  override toString(): string {
    return `${this.value}${this.null}`
  }
}

import { List } from '@skmtc/core/List'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { Maybe } from '@skmtc/core/Nothing'
import type { OasDiscriminator } from '@skmtc/core/OasDiscriminator'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { OasUnion } from '@skmtc/core/OasUnion'
import type { Stringable } from '@skmtc/core/Stringable'
import { ErlangBinary } from '@skmtc/lang-erlang/ErlangBinary'
import { ErlangCase } from '@skmtc/lang-erlang/ErlangCase'
import { ErlangClause } from '@skmtc/lang-erlang/ErlangClause'
import { ErlangSnippet } from '@skmtc/lang-erlang/ErlangSnippet'
import { type ErlangJsonValue, toErlangJsonValue } from './ErlangJson.ts'
import { ErlangJsonNull, ErlangJsonNullable } from './ErlangJsonNullable.ts'
import { ErlangJsonDecodeValue, ErlangJsonPass } from './ErlangJsonScalars.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ErlangJsonUnionArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  schema: OasUnion
  modifiers: Modifiers
  generatorKey: GeneratorKey
  /** The variable that holds the JSON value. */
  subject: Stringable
  depth: number
}

/**
 * A `oneOf` or an `anyOf`.
 *
 * - With a `discriminator` whose `mapping` names each member, the
 *   document says which value is which member: `ErlangJsonTagged`.
 * - Else the JSON does not say which member each value is, and the value
 *   is read as `json:decode/1` gave it: `ErlangJsonUntagged`.
 *
 * `json:encode/1` writes each of them back as it is.
 */
export class ErlangJsonUnion extends ErlangSnippet {
  type = 'union' as const
  // The two fields of the TypeSystemUnion contract that peers read.
  members: ErlangJsonValue[]
  discriminator: Maybe<string>
  modifiers: Modifiers
  value: Stringable
  null: ErlangJsonNull
  decoder: ErlangJsonNullable | ErlangJsonPass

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

    this.discriminator = schema.discriminator
      .map(({ propertyName }) => propertyName)
    this.modifiers = modifiers

    const variants = schema.members.map((member) => ({
      schema: member,
      value: toErlangJsonValue({
        context,
        destinationPath,
        schema: member,
        required: true,
        subject,
        depth,
      }),
    }))

    this.members = variants.map((variant) => variant.value)

    const tagged = variants.map((variant) =>
      new ErlangJsonTaggedClauses({ variant, discriminator: schema.discriminator })
    )

    // A member with no clause can only be read when each value is read as
    // `json:decode/1` gave it.
    const form = tagged.every((member) => member.clauses.length > 0)
      ? new ErlangJsonTagged({
        members: this.members,
        clauses: tagged.flatMap((member) => member.clauses),
        modifiers,
        subject,
      })
      : new ErlangJsonUntagged({ members: this.members, subject })

    this.value = form.value
    this.null = new ErlangJsonNull(modifiers)
    this.decoder = form.decoder
  }

  override toString(): string {
    return `${this.value}${this.null}`
  }
}

type ErlangJsonUntaggedArgs = {
  members: ErlangJsonValue[]
  /** The variable that holds the JSON value. */
  subject: Stringable
}

/**
 * A union with no `mapping`, or with one that does not name each member.
 * The value is read as `json:decode/1` gave it: the JSON does not say
 * which member each value is.
 *
 * - When each member is the same value in JSON and in Erlang (a binary, a
 *   number, a list of them), the type is the union of the members:
 *   `binary() | integer()`.
 * - When a member has a model or an enum, the value is not read into the
 *   type of that member, so the type is `json:decode_value()`. The caller
 *   knows which member it expects, and reads the value with the
 *   `from_json/1` of that member's module.
 */
class ErlangJsonUntagged {
  value: List<ErlangJsonValue> | ErlangJsonDecodeValue
  decoder: ErlangJsonPass

  constructor({ members, subject }: ErlangJsonUntaggedArgs) {
    this.value = members.every((member) => member.decoder.identity)
      ? new List(members, ' | ')
      : new ErlangJsonDecodeValue()

    this.decoder = new ErlangJsonPass(subject)
  }
}

/** One member of a union: its schema, and the producer of its type. */
type ErlangJsonVariant = {
  schema: OasSchema | OasRef<'schema'>
  value: ErlangJsonValue
}

type ErlangJsonTaggedArgs = {
  members: ErlangJsonValue[]
  /** A clause for each value of the discriminator: one or more. */
  clauses: ErlangClause[]
  modifiers: Modifiers
  /** The variable that holds the JSON value. */
  subject: Stringable
}

/**
 * A union whose `discriminator` has a `mapping` that names each member:
 * the document says which value of the discriminator is which member.
 * The type is the union of the members (`cat_model:t() | dog_model:t()`), and the value of the
 * discriminator chooses the decoder of a member.
 *
 * ```erlang
 * case Json of
 *     #{<<"kind">> := <<"cat">>} ->
 *         cat_model:from_json(Json);
 *     #{<<"kind">> := <<"dog">>} ->
 *         dog_model:from_json(Json)
 * end
 * ```
 *
 * The binaries are written out, so text from outside never makes a new
 * atom. A value that the `mapping` does not have fails the `case`
 * (`case_clause`), as JSON of another shape does.
 */
class ErlangJsonTagged {
  value: List<ErlangJsonValue>
  decoder: ErlangJsonNullable

  constructor(
    { members, clauses, modifiers, subject }: ErlangJsonTaggedArgs,
  ) {
    this.value = new List(members, ' | ')

    this.decoder = new ErlangJsonNullable({
      subject,
      modifiers,
      decoder: new ErlangJsonTaggedCase({ subject, clauses }),
    })
  }
}

type ErlangJsonTaggedClausesArgs = {
  variant: ErlangJsonVariant
  discriminator: Maybe<OasDiscriminator>
}

/**
 * The clauses of one member of a union: one for each value of the
 * discriminator that the `mapping` gives it.
 *
 * A `mapping` names a schema as the document does: by its pointer
 * (`#/components/schemas/Cat`) or by its name (`Cat`). A member that the
 * `mapping` does not name, or that is no `$ref`, has no clause, and the
 * union is then read as one with no `mapping`. A union with no
 * `discriminator` or no `mapping` gives no member a clause.
 */
class ErlangJsonTaggedClauses {
  clauses: ErlangClause[]

  constructor({ variant, discriminator }: ErlangJsonTaggedClausesArgs) {
    const { schema, value } = variant
    const names = schema.isRef() ? [schema.$ref, schema.refName] : []

    this.clauses = discriminator
      .map(({ propertyName, mapping }) =>
        Object.entries(mapping)
          .filter(([_tag, target]) => names.includes(target))
          .map(([tag]) =>
            new ErlangClause({
              head: new ErlangJsonTag({
                key: new ErlangBinary(propertyName),
                value: new ErlangBinary(tag),
              }),
              body: value.decoder,
            })
          )
      )
      .valueOr([])
  }
}

type ErlangJsonTagArgs = {
  /** The name of the discriminator property. */
  key: ErlangBinary
  /** One value of it. */
  value: ErlangBinary
}

/** A JSON object whose discriminator has one value, as a pattern: `#{<<"kind">> := <<"cat">>}`. */
class ErlangJsonTag {
  key: ErlangBinary
  value: ErlangBinary

  constructor({ key, value }: ErlangJsonTagArgs) {
    this.key = key
    this.value = value
  }

  toString(): string {
    return `#{${this.key} := ${this.value}}`
  }
}

type ErlangJsonTaggedCaseArgs = {
  /** The variable that holds the JSON value. */
  subject: Stringable
  /** A clause for each value of the discriminator. */
  clauses: ErlangClause[]
}

/** The code that reads a union with a `mapping`: a `case` on the value of the discriminator. */
class ErlangJsonTaggedCase {
  identity = false as const
  value: ErlangCase

  constructor({ subject, clauses }: ErlangJsonTaggedCaseArgs) {
    this.value = new ErlangCase({ subject, clauses })
  }

  toString(): string {
    return `${this.value}`
  }
}

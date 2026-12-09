import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { Modifiers } from '@skmtc/core/Modifiers'
import { type Maybe, nothing } from '@skmtc/core/Nothing'
import type { OasString } from '@skmtc/core/OasString'
import type { Stringable } from '@skmtc/core/Stringable'
import { ErlangAtom } from '@skmtc/lang-erlang/ErlangAtom'
import { ErlangBinary } from '@skmtc/lang-erlang/ErlangBinary'
import { ErlangCase } from '@skmtc/lang-erlang/ErlangCase'
import { ErlangClause } from '@skmtc/lang-erlang/ErlangClause'
import { ErlangList } from '@skmtc/lang-erlang/ErlangList'
import { ErlangSnippet } from '@skmtc/lang-erlang/ErlangSnippet'
import type { ErlangJsonDecoder } from './ErlangJsonDecoder.ts'
import { ErlangJsonNull } from './ErlangJsonNullable.ts'
import { ErlangJsonPass } from './ErlangJsonScalars.ts'

/**
 * The atoms that `json:encode/1` does not write as a string: `null` is the
 * JSON `null`, and `true` and `false` are the JSON booleans.
 */
const JSON_ATOMS: ReadonlySet<string> = new Set(['null', 'true', 'false'])

type ErlangJsonStringArgs = {
  context: GenerateContextType
  stringSchema: OasString
  modifiers: Modifiers
  generatorKey: GeneratorKey
  /** The variable that holds the JSON value. */
  subject: Stringable
}

/**
 * A string: `binary()`, or an atom for each value of an enum
 * (`pending | shipped | binary()`).
 *
 * `null` in the enum of a nullable string is not a value of its own: it is
 * the `null` that `nullable` gives the type.
 */
export class ErlangJsonString extends ErlangSnippet {
  type = 'string' as const
  stringSchema: OasString
  // format + enums are part of the TypeSystemString contract peers rely on.
  format: Maybe<string>
  enums: Maybe<string[] | (string | null)[]>
  modifiers: Modifiers
  value: ErlangJsonBinary | ErlangJsonEnum
  null: ErlangJsonNull
  decoder: ErlangJsonDecoder

  constructor(
    { context, stringSchema, generatorKey, modifiers, subject }:
      ErlangJsonStringArgs,
  ) {
    super({
      context,
      generatorKey,
      stackTrail: stringSchema.stackTrail.clone(),
    })

    this.stringSchema = stringSchema
    this.format = stringSchema.format
    this.enums = stringSchema.enums
    this.modifiers = modifiers

    // Each value once, and only a value that is safe as an atom: one
    // that an atom can hold, and that `json:encode/1` writes back as the
    // same string. Any other value stays a binary, as a value that the
    // enum does not have.
    const values = this.enums.map((enums: Array<string | null>) =>
      Array.from(new Set(enums)).filter(
        (value): value is string =>
          value !== null && !JSON_ATOMS.has(value) &&
          ErlangAtom.toLength(value) <= ErlangAtom.MAX_LENGTH,
      )
    )

    // An enum with no value that is safe as an atom is a binary, as no
    // enum is.
    this.value = values
      .map((values) =>
        values.length === 0 ? nothing : new ErlangJsonEnum({ values, subject })
      )
      .valueOr(new ErlangJsonBinary(subject))

    this.null = new ErlangJsonNull(modifiers)
    this.decoder = this.value.decoder
  }

  override toString(): string {
    return `${this.value}${this.null}`
  }
}

/** A string with no enum, for each format: `json:decode/1` gives a JSON string as a binary. */
class ErlangJsonBinary {
  decoder: ErlangJsonPass

  constructor(subject: Stringable) {
    this.decoder = new ErlangJsonPass(subject)
  }

  toString(): string {
    return 'binary()'
  }
}

type ErlangJsonEnumArgs = {
  /** The values of the enum that are atoms. */
  values: string[]
  /** The variable that holds the JSON value. */
  subject: Stringable
}

/**
 * The values of an enum: an atom for each, and `binary()` for a value that
 * the enum does not have (`pending | shipped | binary()`). An API can add
 * a value to an enum, and a client that was generated before that still
 * reads the response.
 */
class ErlangJsonEnum {
  atoms: ErlangList<ErlangAtom>
  decoder: ErlangJsonEnumDecoder

  constructor({ values, subject }: ErlangJsonEnumArgs) {
    this.atoms = ErlangList.toUnion(
      values.map((value) => new ErlangAtom(value)),
    )

    this.decoder = new ErlangJsonEnumDecoder({ values, subject })
  }

  toString(): string {
    return `${this.atoms} | binary()`
  }
}

/**
 * The code that reads a value of an enum: each value becomes its atom, and
 * any other value stays as it is.
 *
 * ```erlang
 * case Json of
 *     <<"pending">> ->
 *         pending;
 *     <<"shipped">> ->
 *         shipped;
 *     _ ->
 *         Json
 * end
 * ```
 *
 * The atoms are written out, so text from outside never makes a new atom.
 * `null` is a value that the enum does not have, so it stays `null`.
 */
class ErlangJsonEnumDecoder {
  identity = false as const
  value: ErlangCase

  constructor({ values, subject }: ErlangJsonEnumArgs) {
    this.value = new ErlangCase({
      subject,
      clauses: [
        ...values.map((value) =>
          new ErlangClause({
            head: new ErlangBinary(value),
            body: new ErlangAtom(value),
          })
        ),
        new ErlangClause({ head: '_', body: subject }),
      ],
    })
  }

  toString(): string {
    return `${this.value}`
  }
}

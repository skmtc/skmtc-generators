import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasString } from '@skmtc/core/oas'
import { ErlangAtom } from '@skmtc/lang-erlang/ErlangAtom'
import { ErlangCase } from '@skmtc/lang-erlang/ErlangCase'
import { ErlangClause } from '@skmtc/lang-erlang/ErlangClause'
import { ErlangList } from '@skmtc/lang-erlang/ErlangList'
import { ErlangSnippet } from '@skmtc/lang-erlang/ErlangSnippet'
import { toBinaryLiteral } from '@skmtc/lang-erlang/toBinaryLiteral'
import { ErlangJsonNull } from './ErlangJsonNullable.ts'
import { ErlangJsonPass } from './ErlangJsonScalars.ts'

/** The type of a string with no enum, for each format: `json:decode/1` gives a JSON string as a binary. */
const BINARY = 'binary()'

type ErlangJsonStringArgs = {
  context: GenerateContextType
  stringSchema: OasString
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

/**
 * A string: `binary()`, or an atom for each value of an enum
 * (`pending | shipped`).
 *
 * `null` in the enum of a nullable string is not a value of its own: it is
 * the `null` that `nullable` gives the type.
 */
export class ErlangJsonString extends ErlangSnippet {
  type = 'string' as const
  stringSchema: OasString
  // format + enums are part of the TypeSystemString contract peers rely on.
  format: string | undefined
  enums: string[] | (string | null)[] | undefined
  modifiers: Modifiers
  value: ErlangList<ErlangAtom> | typeof BINARY
  null: ErlangJsonNull

  constructor(
    { context, stringSchema, generatorKey, modifiers }: ErlangJsonStringArgs,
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

    const enums: (string | null)[] = stringSchema.enums ?? []

    const atoms = ErlangList.toUnion(
      enums.map((value) => value === null ? undefined : new ErlangAtom(value)),
    )

    this.value = atoms.values.length === 0 ? BINARY : atoms

    this.null = new ErlangJsonNull(modifiers)
  }

  override toString(): string {
    return `${this.value}${this.null}`
  }
}

type ErlangJsonStringDecoderArgs = {
  stringSchema: OasString
  modifiers: Modifiers
  /** The variable that holds the JSON value. */
  subject: string
}

/**
 * The code that reads a string. A string with no enum is a binary in JSON
 * and in Erlang. A value of an enum becomes its atom:
 *
 * ```erlang
 * case Json of
 *     <<"pending">> ->
 *         pending;
 *     <<"shipped">> ->
 *         shipped
 * end
 * ```
 *
 * The atoms are written out, so text from outside never makes a new atom.
 * A value that the enum does not have fails with a `case_clause` error.
 */
export class ErlangJsonStringDecoder {
  identity: boolean
  value: ErlangCase | ErlangJsonPass

  constructor(
    { stringSchema, modifiers, subject }: ErlangJsonStringDecoderArgs,
  ) {
    const enums: (string | null)[] = stringSchema.enums ?? []
    const values = enums.filter((value) => value !== null)

    this.identity = values.length === 0

    this.value = this.identity
      ? new ErlangJsonPass({ subject })
      : new ErlangCase({
        subject,
        clauses: [
          ...values.map((value) =>
            new ErlangClause({
              head: toBinaryLiteral(value),
              body: new ErlangAtom(value),
            })
          ),
          modifiers.nullable === true
            ? new ErlangClause({ head: 'null', body: 'null' })
            : undefined,
        ],
      })
  }

  toString(): string {
    return `${this.value}`
  }
}

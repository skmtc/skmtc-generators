import type { Modifiers } from '@skmtc/core/Modifiers'
import { ErlangCase } from '@skmtc/lang-erlang/ErlangCase'
import { ErlangClause } from '@skmtc/lang-erlang/ErlangClause'
import type { ErlangJsonDecoder } from './ErlangJsonDecoder.ts'

/**
 * The `null` of a type: ` | null` after a type whose value can be `null`,
 * and nothing after any other type. `json:decode/1` gives a JSON `null` as
 * the atom `null`, and `json:encode/1` writes that atom back as `null`.
 *
 * A value that can be absent has no part here: the map that holds it has
 * the key or does not (`=>` in the type of the map).
 */
export class ErlangJsonNull {
  nullable: boolean

  constructor({ nullable }: Modifiers) {
    this.nullable = nullable === true
  }

  toString(): string {
    return this.nullable ? ' | null' : ''
  }
}

type ErlangJsonNullableArgs = {
  /** The variable that holds the JSON value. */
  subject: string
  modifiers: Modifiers
  decoder: ErlangJsonDecoder
}

/**
 * The code that reads a value that can be `null`: `null` stays `null`, and
 * any other value goes to the decoder.
 *
 * ```erlang
 * case Value of
 *     null ->
 *         null;
 *     _ ->
 *         address_model:from_json(Value)
 * end
 * ```
 *
 * A value that the decoder gives back as it is needs no `case`, and has
 * none.
 */
export class ErlangJsonNullable {
  identity: boolean
  guarded: boolean
  decoder: ErlangJsonDecoder
  guard: ErlangCase

  constructor({ subject, modifiers, decoder }: ErlangJsonNullableArgs) {
    this.identity = decoder.identity
    this.guarded = modifiers.nullable === true && !decoder.identity
    this.decoder = decoder

    this.guard = new ErlangCase({
      subject,
      clauses: [
        new ErlangClause({ head: 'null', body: 'null' }),
        new ErlangClause({ head: '_', body: decoder }),
      ],
    })
  }

  toString(): string {
    return `${this.guarded ? this.guard : this.decoder}`
  }
}

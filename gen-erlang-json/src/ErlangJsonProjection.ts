import type { ContentSettings } from '@skmtc/core/dsl'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { RefParts } from '@skmtc/core/refFns'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { createType } from '@skmtc/lang-erlang/createIdentifier'
import { ErlangDoc } from '@skmtc/lang-erlang/ErlangDoc'
import { ErlangIndented } from '@skmtc/lang-erlang/ErlangIndented'
import { toErlangJsonType } from './ErlangJson.ts'
import { toErlangJsonDecodeValue } from './ErlangJsonDecoder.ts'
import { ErlangJsonBase } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'

type ConstructorArgs = {
  context: GenerateContextType
  destinationPath: string
  ref: RefParts
  settings: ContentSettings<EnrichmentSchema>
}

/**
 * One model: a module with the type `t()` of the model, and the
 * functions that read and write it as JSON with the `json` module of
 * OTP.
 *
 * - `decode/1` reads JSON text into a value of `t()`.
 * - `encode/1` writes a value of `t()` as JSON text. Each value of `t()`
 *   is one that `json:encode/1` takes: an atom key is written as its
 *   text.
 * - `from_json/1` reads what `json:decode/1` gave into a value of `t()`.
 *   Another model calls it for a property that refers to this one.
 */
export class ErlangJsonProjection extends ErlangJsonBase {
  doc: ErlangDoc
  type: TypeSystemValue
  decoder: ErlangIndented

  constructor({ context, ref, settings, destinationPath }: ConstructorArgs) {
    super({ context, ref, settings })

    const schema = context.resolveSchemaRefOnce(ref)

    this.doc = new ErlangDoc({
      text: 'description' in schema ? schema.description : undefined,
    })

    this.type = toErlangJsonType({
      schema,
      required: true,
      destinationPath,
      context,
    })

    this.decoder = new ErlangIndented(
      toErlangJsonDecodeValue({
        schema,
        subject: 'Json',
        depth: 0,
        destinationPath,
        context,
      }),
    )
  }

  // These two statics let another generator insert an inline schema with
  // `insertNormalizedModel`. Its definition is a type in the module of
  // the generator that inserts it.
  static schemaToValueFn = (...args: Parameters<typeof toErlangJsonType>) => {
    return toErlangJsonType(...args)
  }

  static createIdentifier = createType

  override toString(): string {
    return `-export([decode/1, encode/1, from_json/1]).
-export_type([t/0]).

${this.doc}-type t() :: ${this.type}.

-doc "Reads a value of \`t()\` from JSON text.".
-spec decode(binary()) -> t().
decode(Json) ->
    from_json(json:decode(Json)).

-doc "Writes a value of \`t()\` as JSON text.".
-spec encode(t()) -> iodata().
encode(Value) ->
    json:encode(Value).

-doc "Reads a value of \`t()\` from a value that \`json:decode/1\` gave.".
-spec from_json(json:decode_value()) -> t().
from_json(Json) ->
${this.decoder}.`
  }
}

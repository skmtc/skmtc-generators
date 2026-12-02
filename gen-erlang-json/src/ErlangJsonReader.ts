import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { Stringable } from '@skmtc/core/Stringable'
import { createType } from '@skmtc/lang-erlang/createIdentifier'
import { ErlangDefinition } from '@skmtc/lang-erlang/ErlangDefinition'
import {
  ErlangFunction,
  ErlangParameter,
} from '@skmtc/lang-erlang/ErlangFunction'
import {
  ErlangFunRef,
  ErlangRemoteFunRef,
} from '@skmtc/lang-erlang/ErlangFunRef'
import { ErlangLocalType } from '@skmtc/lang-erlang/ErlangLocalType'
import type { ErlangRemoteType } from '@skmtc/lang-erlang/ErlangRemoteType'
import { register } from '@skmtc/lang-erlang/register'
import { FROM_JSON, JSON_VARIABLE, toFromJsonName } from './base.ts'
import { toErlangJsonValue } from './ErlangJson.ts'
import { ErlangJsonRef } from './ErlangJsonRef.ts'
import { ErlangJsonDecodeValue } from './ErlangJsonScalars.ts'

/** Constructor arguments for {@link ErlangJsonReader}. */
export type ErlangJsonReaderArgs = {
  context: GenerateContextType
  /** The file of the generator that reads the value. */
  destinationPath: string
  schema: OasSchema | OasRef<'schema'>
  /** The name of the type when the document gives the schema none. */
  fallbackName: string
}

/**
 * A schema whose JSON another generator reads: the response of an
 * operation. It has the `type` of the value, as a spec writes it, and the
 * `decoder`: the function that reads the value from what `json:decode/1`
 * gave, as a value to give to another function.
 *
 * | Schema | `type` | `decoder` |
 * |---|---|---|
 * | A `$ref` | `pet_model:t()` | `fun pet_model:from_json/1` |
 * | A schema with no name | `get_pets_response()` | `fun get_pets_response_from_json/1` |
 *
 * For a schema with no name, the type and the function are in the file
 * of the generator that reads the value, under `fallbackName`. The
 * module exports the type, and not the function.
 */
export class ErlangJsonReader {
  type: Stringable
  decoder: Stringable

  constructor(args: ErlangJsonReaderArgs) {
    const { schema } = args

    const source = schema.isRef()
      ? new ErlangJsonModelReader({ ...args, ref: schema })
      : new ErlangJsonInlineReader({ ...args, schema })

    this.type = source.type
    this.decoder = source.decoder
  }
}

type ErlangJsonModelReaderArgs = {
  context: GenerateContextType
  destinationPath: string
  ref: OasRef<'schema'>
}

/** A `$ref`: the type and the `from_json/1` of the model's module. */
class ErlangJsonModelReader {
  type: ErlangRemoteType
  decoder: ErlangRemoteFunRef

  constructor({ context, destinationPath, ref }: ErlangJsonModelReaderArgs) {
    const model = new ErlangJsonRef({
      context,
      destinationPath,
      ref,
      modifiers: { required: true },
      subject: JSON_VARIABLE,
    })

    this.type = model.value

    this.decoder = new ErlangRemoteFunRef({
      module: model.name,
      name: FROM_JSON,
      arity: 1,
    })
  }
}

type ErlangJsonInlineReaderArgs = {
  context: GenerateContextType
  destinationPath: string
  schema: OasSchema
  fallbackName: string
}

/**
 * A schema with no name: a type, and beside it the function that reads
 * a value of that type.
 *
 * ```erlang
 * -type get_pets_response() :: [pet_model:t()].
 *
 * -spec get_pets_response_from_json(Json) ->
 *     get_pets_response()
 * when
 *     Json :: json:decode_value().
 * get_pets_response_from_json(Json) ->
 *     [pet_model:from_json(Item) || Item <- Json].
 * ```
 */
class ErlangJsonInlineReader {
  type: ErlangLocalType
  decoder: ErlangFunRef

  constructor(
    { context, destinationPath, schema, fallbackName }:
      ErlangJsonInlineReaderArgs,
  ) {
    const value = toErlangJsonValue({
      context,
      destinationPath,
      schema,
      required: true,
      subject: JSON_VARIABLE,
      depth: 0,
    })

    const fromJson = new ErlangFunction({
      name: toFromJsonName(fallbackName),
      parameters: [
        new ErlangParameter({
          name: JSON_VARIABLE,
          type: new ErlangJsonDecodeValue(),
        }),
      ],
      result: new ErlangLocalType(fallbackName),
      expressions: [value.decoder],
      exported: false,
    })

    this.type = new ErlangLocalType(fallbackName)

    this.decoder = new ErlangFunRef({
      name: fromJson.identifier.name,
      arity: 1,
    })

    // These lines do what the inline branch of core's
    // `insertNormalizedModel` does: the router gives the value, and the
    // value is registered as a type under `fallbackName`. They are here
    // because of a gap in core. `insertNormalizedModel` gives the value
    // back as `TypeSystemOutput`, so its `decoder` cannot be read with no
    // cast, and it has no way to register the function beside the type.
    // It also looks the definition up first (`findDefinition`), and this
    // code does not: the name comes from one operation, so nothing else
    // asks for it.
    register(context, {
      destinationPath,
      definitions: [
        new ErlangDefinition({
          context,
          identifier: createType(fallbackName),
          value,
        }),
        new ErlangDefinition({
          context,
          identifier: fromJson.identifier,
          value: fromJson,
        }),
      ],
    })
  }
}

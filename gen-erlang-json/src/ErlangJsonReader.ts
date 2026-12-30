import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { nothing } from '@skmtc/core/Nothing'
import type { Stringable } from '@skmtc/core/Stringable'
import type { ParamsProjectionConstructorArgs } from '@skmtc/core/toParamsProjectionBase'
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
import {
  FROM_JSON,
  InlineDecoderBase,
  type InlineSchemaParams,
  InlineTypeBase,
  JSON_VARIABLE,
} from './base.ts'
import { type ErlangJsonValue, toErlangJsonValue } from './ErlangJson.ts'
import { ErlangJsonRef } from './ErlangJsonRef.ts'
import { ErlangJsonDecodeValue } from './ErlangJsonScalars.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

/** Constructor arguments for {@link ErlangJsonReader}. */
export type ErlangJsonReaderArgs = {
  context: GenerateContextType
  /** The file of the generator that reads the value. */
  destinationPath: WorkspacePath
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
  destinationPath: WorkspacePath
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
      modifiers: { required: true, nullable: false },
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

/**
 * The type of a schema with no name, in the file of the generator that
 * reads the value.
 */
class ErlangJsonInlineType extends InlineTypeBase {
  value: ErlangJsonValue

  constructor(args: ParamsProjectionConstructorArgs<InlineSchemaParams>) {
    super(args)

    const { schema, destinationPath } = args.params

    this.value = toErlangJsonValue({
      context: args.context,
      destinationPath,
      schema,
      required: true,
      subject: JSON_VARIABLE,
      depth: 0,
    })
  }

  override toString(): string {
    return `${this.value}`
  }
}

/** The function that reads a value of an {@link ErlangJsonInlineType}, beside the type. */
class ErlangJsonInlineDecoder extends InlineDecoderBase {
  value: ErlangFunction

  constructor(args: ParamsProjectionConstructorArgs<InlineSchemaParams>) {
    super(args)

    // An insert is made once: this is the type that the reader has.
    const type = args.context.insert({ projection: ErlangJsonInlineType, params: args.params })

    this.value = new ErlangFunction({
      name: this.settings.identifier.name,
      description: nothing,
      parameters: [
        new ErlangParameter({
          name: JSON_VARIABLE,
          type: new ErlangJsonDecodeValue(),
        }),
      ],
      result: new ErlangLocalType(type.toName()),
      expressions: [type.toValue().value.decoder],
      exported: false,
    })
  }

  override toString(): string {
    return `${this.value}`
  }
}

type ErlangJsonInlineReaderArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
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
    const params: InlineSchemaParams = { name: fallbackName, schema, destinationPath }

    this.type = new ErlangLocalType(
      context.insert({ projection: ErlangJsonInlineType, params }).toName(),
    )

    this.decoder = new ErlangFunRef({
      name: context.insert({ projection: ErlangJsonInlineDecoder, params }).toName(),
      arity: 1,
    })
  }
}

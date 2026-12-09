import type { ContentSettings } from '@skmtc/core/ContentSettings'
import type { GenerateContextType } from '@skmtc/core/generate'
import { Maybe } from '@skmtc/core/Nothing'
import type { RefParts } from '@skmtc/core/refFns'
import type { SchemaToValueFn } from '@skmtc/core/TypeSystem'
import { createType } from '@skmtc/lang-erlang/createIdentifier'
import { ErlangCall, ErlangRemoteCall } from '@skmtc/lang-erlang/ErlangCall'
import { ErlangDefinition } from '@skmtc/lang-erlang/ErlangDefinition'
import { ErlangDoc } from '@skmtc/lang-erlang/ErlangDoc'
import {
  ErlangFunction,
  ErlangParameter,
} from '@skmtc/lang-erlang/ErlangFunction'
import { ErlangLocalType } from '@skmtc/lang-erlang/ErlangLocalType'
import { type ErlangJsonValue, toErlangJsonValue } from './ErlangJson.ts'
import { ErlangJsonBase, FROM_JSON, JSON_VARIABLE, TYPE_NAME } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { ErlangJsonDecodeValue } from './ErlangJsonScalars.ts'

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
 *
 * The projection is the module: it renders the `-moduledoc`. It registers
 * the type and the functions in its file, and the file writes them below
 * its export attributes.
 */
export class ErlangJsonProjection extends ErlangJsonBase {
  doc: ErlangDoc
  type: ErlangJsonValue
  decode: ErlangFunction
  encode: ErlangFunction
  fromJson: ErlangFunction

  constructor({ context, ref, settings, destinationPath }: ConstructorArgs) {
    super({ context, ref, settings })

    const schema = context.resolveSchemaRefOnce(ref)
    // A `$ref` has the description next to it as a string, and a schema
    // has a `Maybe`.
    const description = schema.isRef()
      ? Maybe.fromUndefined(schema.description)
      : schema.description
    const model = new ErlangLocalType(TYPE_NAME)

    this.doc = new ErlangDoc({ text: description, attribute: 'moduledoc' })

    this.type = toErlangJsonValue({
      schema,
      required: true,
      destinationPath,
      context,
      subject: JSON_VARIABLE,
      depth: 0,
    })

    this.decode = new ErlangFunction({
      name: 'decode',
      description: 'Reads a value of `t()` from JSON text.',
      parameters: [
        new ErlangParameter({
          name: JSON_VARIABLE,
          type: new ErlangLocalType('binary'),
        }),
      ],
      result: model,
      expressions: [
        new ErlangCall({
          function: FROM_JSON,
          arguments: [
            new ErlangRemoteCall({
              module: 'json',
              function: 'decode',
              arguments: [JSON_VARIABLE],
            }),
          ],
        }),
      ],
    })

    this.encode = new ErlangFunction({
      name: 'encode',
      description: 'Writes a value of `t()` as JSON text.',
      parameters: [new ErlangParameter({ name: 'Value', type: model })],
      result: new ErlangLocalType('iodata'),
      expressions: [
        new ErlangRemoteCall({
          module: 'json',
          function: 'encode',
          arguments: ['Value'],
        }),
      ],
    })

    this.fromJson = new ErlangFunction({
      name: FROM_JSON,
      description:
        'Reads a value of `t()` from a value that `json:decode/1` gave.',
      parameters: [
        new ErlangParameter({
          name: JSON_VARIABLE,
          type: new ErlangJsonDecodeValue(),
        }),
      ],
      result: model,
      expressions: [this.type.decoder],
    })

    this.register({
      definitions: [
        new ErlangDefinition({
          context,
          identifier: createType(TYPE_NAME),
          value: this.type,
          description: description.valueOr(''),
        }),
        ...[this.decode, this.encode, this.fromJson].map((value) =>
          new ErlangDefinition({ context, identifier: value.identifier, value })
        ),
      ],
    })
  }

  // These two statics let another generator insert a schema with no
  // `$ref` with `insertNormalizedModel`: the object of
  // `operation.toParametersObject()`, or a body that is an array or a
  // scalar. The parser makes each other inline object, enum and union a
  // component. The definition is a type in the module of the generator
  // that inserts it.
  static schemaToValueFn: SchemaToValueFn = (
    { context, destinationPath, schema, required },
  ) =>
    toErlangJsonValue({
      context,
      destinationPath,
      schema,
      required,
      subject: JSON_VARIABLE,
      depth: 0,
    })

  static createIdentifier = createType

  override toString(): string {
    return `${this.doc}`
  }
}

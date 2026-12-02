import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasRef, OasSchema } from '@skmtc/core/oas'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { ErlangSnippet } from '@skmtc/lang-erlang/ErlangSnippet'
import { toVariable } from './base.ts'
import { toErlangJsonType } from './ErlangJson.ts'
import {
  type ErlangJsonDecoder,
  toErlangJsonDecodeValue,
} from './ErlangJsonDecoder.ts'
import { ErlangJsonNull } from './ErlangJsonNullable.ts'

type ErlangJsonArrayArgs = {
  context: GenerateContextType
  destinationPath: string
  items: OasSchema | OasRef<'schema'>
  schema?: OasSchema | OasRef<'schema'>
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

/** An array: a list, `[order_item_model:t()]`. */
export class ErlangJsonArray extends ErlangSnippet {
  type = 'array' as const
  items: TypeSystemValue
  modifiers: Modifiers
  null: ErlangJsonNull

  constructor(
    { context, generatorKey, destinationPath, items, modifiers, schema }:
      ErlangJsonArrayArgs,
  ) {
    super({ context, generatorKey, stackTrail: schema?.stackTrail.clone() })

    this.modifiers = modifiers
    this.null = new ErlangJsonNull(modifiers)

    this.items = toErlangJsonType({
      destinationPath,
      schema: items,
      required: true,
      context,
    })
  }

  override toString(): string {
    return `[${this.items}]${this.null}`
  }
}

type ErlangJsonArrayDecoderArgs = {
  context: GenerateContextType
  destinationPath: string
  items: OasSchema | OasRef<'schema'>
  /** The variable that holds the JSON value. */
  subject: string
  depth: number
}

/**
 * The code that reads an array: each item, read by its own decoder.
 *
 * ```erlang
 * [order_item_model:from_json(Item) || Item <- Value]
 * ```
 *
 * A list whose items are the same in JSON and in Erlang is the list as it
 * is.
 */
export class ErlangJsonArrayDecoder {
  identity: boolean
  subject: string
  item: string
  items: ErlangJsonDecoder

  constructor(
    { context, destinationPath, items, subject, depth }:
      ErlangJsonArrayDecoderArgs,
  ) {
    this.subject = subject
    this.item = toVariable('Item', depth)

    this.items = toErlangJsonDecodeValue({
      context,
      destinationPath,
      schema: items,
      subject: this.item,
      depth: depth + 1,
    })

    this.identity = this.items.identity
  }

  toString(): string {
    return this.identity
      ? this.subject
      : `[${this.items} || ${this.item} <- ${this.subject}]`
  }
}

import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasArray } from '@skmtc/core/OasArray'
import type { Stringable } from '@skmtc/core/Stringable'
import { ErlangSnippet } from '@skmtc/lang-erlang/ErlangSnippet'
import { ErlangVariable } from '@skmtc/lang-erlang/ErlangVariable'
import { type ErlangJsonValue, toErlangJsonValue } from './ErlangJson.ts'
import type { ErlangJsonDecoder } from './ErlangJsonDecoder.ts'
import { ErlangJsonNull, ErlangJsonNullable } from './ErlangJsonNullable.ts'
import { ErlangJsonPass } from './ErlangJsonScalars.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ErlangJsonArrayArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  schema: OasArray
  modifiers: Modifiers
  generatorKey: GeneratorKey
  /** The variable that holds the JSON value. */
  subject: Stringable
  depth: number
}

/** An array: a list, `[order_item_model:t()]`. */
export class ErlangJsonArray extends ErlangSnippet {
  type = 'array' as const
  items: ErlangJsonValue
  modifiers: Modifiers
  null: ErlangJsonNull
  decoder: ErlangJsonNullable

  constructor(
    {
      context,
      generatorKey,
      destinationPath,
      modifiers,
      schema,
      subject,
      depth,
    }: ErlangJsonArrayArgs,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.modifiers = modifiers
    this.null = new ErlangJsonNull(modifiers)

    const item = new ErlangVariable({ name: 'Item', depth })

    this.items = toErlangJsonValue({
      destinationPath,
      schema: schema.items,
      required: true,
      context,
      subject: item,
      depth: depth + 1,
    })

    // A list whose items are the same in JSON and in Erlang is the list
    // as it is.
    this.decoder = new ErlangJsonNullable({
      subject,
      modifiers,
      decoder: this.items.decoder.identity
        ? new ErlangJsonPass(subject)
        : new ErlangJsonItems({ subject, item, decoder: this.items.decoder }),
    })
  }

  override toString(): string {
    return `[${this.items}]${this.null}`
  }
}

type ErlangJsonItemsArgs = {
  /** The variable that holds the JSON array. */
  subject: Stringable
  /** The variable of one item. */
  item: ErlangVariable
  /** The code that reads one item. */
  decoder: ErlangJsonDecoder
}

/**
 * The code that reads an array: each item, read by its own decoder.
 *
 * ```erlang
 * [order_item_model:from_json(Item) || Item <- Value]
 * ```
 */
class ErlangJsonItems {
  identity = false as const
  subject: Stringable
  item: ErlangVariable
  decoder: ErlangJsonDecoder

  constructor({ subject, item, decoder }: ErlangJsonItemsArgs) {
    this.subject = subject
    this.item = item
    this.decoder = decoder
  }

  toString(): string {
    return `[${this.decoder} || ${this.item} <- ${this.subject}]`
  }
}

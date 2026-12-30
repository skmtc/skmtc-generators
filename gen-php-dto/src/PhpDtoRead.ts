import type { Modifiers } from '@skmtc/core/Modifiers'
import { nothing } from '@skmtc/core/Nothing'
import type { Stringable } from '@skmtc/core/Stringable'
import { PhpCall } from '@skmtc/lang-php/PhpCall'
import {
  PhpArrowFunction,
  PhpObjectCast,
  PhpOrNull,
  PhpWhenSet,
} from '@skmtc/lang-php/PhpExpression'
import { PhpParameter } from '@skmtc/lang-php/PhpMethod'
import { ITEM } from './base.ts'
import { PhpDtoNullability } from './PhpDtoNullable.ts'

/** The code that reads a value of one schema from what `json_decode` gave. */
export type PhpDtoRead = PhpDtoPlainRead | PhpDtoDecodedRead | PhpDtoItemsRead

type PhpDtoPlainReadArgs = {
  /** The value as `json_decode` gave it: `$attributes['id']`, `$item`. */
  expression: Stringable
  modifiers: Modifiers
}

/**
 * The read of a value that `json_decode` gives in its PHP form: a string,
 * a number, a boolean, an array of those, any value.
 *
 * ```php
 * $attributes['id']
 * $attributes['note'] ?? null
 * ```
 *
 * A key that can be absent is read with `?? null`, so PHP does not warn
 * about a key that is not there. A key that the document requires is read
 * as it is, also when its value can be `null`: PHP then warns when a
 * response leaves it out.
 */
export class PhpDtoPlainRead {
  /** The value is used as `json_decode` gave it. */
  isPlain = true
  value: Stringable

  constructor({ expression, modifiers }: PhpDtoPlainReadArgs) {
    this.value = new PhpDtoNullability(modifiers).canBeAbsent
      ? new PhpOrNull(expression)
      : expression
  }

  toString(): string {
    return `${this.value}`
  }
}

type PhpDtoDecodedReadArgs = {
  /** The value as `json_decode` gave it: `$attributes['shipTo']`, `$item`. */
  expression: Stringable
  /** The code that makes the PHP value from the expression: `Address::from($attributes['shipTo'])`. */
  decoded: Stringable
  modifiers: Modifiers
}

/**
 * The read of a value that PHP code makes from what `json_decode` gave: a
 * class, a case of an enum, an array of those.
 *
 * ```php
 * Address::from($attributes['shipTo'])
 * isset($attributes['shipTo']) ? Address::from($attributes['shipTo']) : null
 * ```
 *
 * `isset` is false for a key that is not there and for `null`, so a value
 * that can be absent or `null` is made only when there is one.
 */
export class PhpDtoDecodedRead {
  isPlain = false
  value: Stringable

  constructor({ expression, decoded, modifiers }: PhpDtoDecodedReadArgs) {
    this.value = new PhpDtoNullability(modifiers).canBeNull
      ? new PhpWhenSet({ subject: expression, value: decoded })
      : decoded
  }

  toString(): string {
    return `${this.value}`
  }
}

type PhpDtoItemsReadArgs = {
  /** The array as `json_decode` gave it. */
  expression: Stringable
  /** The type of one item, and its read from the variable of {@link ITEM}. */
  items: Stringable & { read: PhpDtoRead }
  modifiers: Modifiers
  /**
   * Whether the array is a JSON array, and not a JSON object. `array_map`
   * keeps the keys, which a map needs. A list has none to keep, and
   * `array_values` makes the result a `list` for PHPStan and Psalm.
   */
  list: boolean
}

/**
 * The read of the items of an array or of the values of a map.
 *
 * ```php
 * array_values(array_map(static fn (mixed $item): OrderItem => OrderItem::from($item), $attributes['items']))
 * array_map(static fn (mixed $item): OrderItem => OrderItem::from($item), $attributes['byName'])
 * ```
 *
 * Items that `json_decode` gives in their PHP form need no function: the
 * array is read as it is.
 */
export class PhpDtoItemsRead {
  isPlain: boolean
  value: PhpDtoPlainRead | PhpDtoDecodedRead

  constructor({ expression, items, modifiers, list }: PhpDtoItemsReadArgs) {
    this.isPlain = items.read.isPlain

    const mapped = new PhpCall({
      callee: 'array_map',
      arguments: [
        new PhpArrowFunction({
          parameters: [
            new PhpParameter({
              name: ITEM,
              type: 'mixed',
              defaultValue: nothing,
              description: nothing,
            }),
          ],
          returnType: items,
          body: items.read,
        }),
        expression,
      ],
    })

    this.value = items.read.isPlain
      ? new PhpDtoPlainRead({ expression, modifiers })
      : new PhpDtoDecodedRead({
        expression,
        modifiers,
        decoded: list
          ? new PhpCall({ callee: 'array_values', arguments: [mapped] })
          : mapped,
      })
  }

  toString(): string {
    return `${this.value}`
  }
}

type PhpDtoMapWriteArgs = {
  /** The array where `json_encode` reads it: `$this->labels`. */
  output: Stringable
  modifiers: Modifiers
}

/**
 * The write of a map. `json_encode` writes an empty PHP array as `[]`, and
 * a map is a JSON object, so the array is given as an object.
 *
 * ```php
 * (object) $this->labels
 * isset($this->labels) ? (object) $this->labels : null
 * ```
 */
export class PhpDtoMapWrite {
  value: Stringable

  constructor({ output, modifiers }: PhpDtoMapWriteArgs) {
    this.value = new PhpDtoNullability(modifiers).canBeNull
      ? new PhpWhenSet({ subject: output, value: new PhpObjectCast(output) })
      : new PhpObjectCast(output)
  }

  toString(): string {
    return `${this.value}`
  }
}

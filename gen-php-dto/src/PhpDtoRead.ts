import type { Stringable } from '@skmtc/core/Stringable'
import type { Modifiers } from '@skmtc/core/Modifiers'
import { PhpDtoNullability } from './PhpDtoNullable.ts'

type PhpDtoPlainReadArgs = {
  /** The value as `json_decode` gave it: `$data['id']`, `$item`. */
  expression: Stringable
  modifiers: Modifiers
}

/**
 * The read of a value that `json_decode` gives in its PHP form: a string,
 * a number, a boolean, an array of those, any value.
 *
 * ```php
 * $data['id']
 * $data['note'] ?? null
 * ```
 *
 * A key that can be absent is read with `?? null`, so PHP does not warn
 * about a key that is not there.
 */
export class PhpDtoPlainRead {
  expression: Stringable
  nullability: PhpDtoNullability

  constructor({ expression, modifiers }: PhpDtoPlainReadArgs) {
    this.expression = expression
    this.nullability = new PhpDtoNullability(modifiers)
  }

  toString(): string {
    return this.nullability.canBeNull
      ? `${this.expression} ?? null`
      : `${this.expression}`
  }
}

type PhpDtoDecodedReadArgs = {
  /** The value as `json_decode` gave it: `$data['shipTo']`, `$item`. */
  expression: Stringable
  /** The code that makes the PHP value from the expression: `Address::fromArray($data['shipTo'])`. */
  decoded: Stringable
  modifiers: Modifiers
}

/**
 * The read of a value that PHP code makes from what `json_decode` gave: a
 * class, a case of an enum, an array of those.
 *
 * ```php
 * Address::fromArray($data['shipTo'])
 * isset($data['shipTo']) ? Address::fromArray($data['shipTo']) : null
 * ```
 *
 * `isset` is false for a key that is not there and for `null`, so a value
 * that can be absent or `null` is made only when there is one.
 */
export class PhpDtoDecodedRead {
  expression: Stringable
  decoded: Stringable
  nullability: PhpDtoNullability

  constructor({ expression, decoded, modifiers }: PhpDtoDecodedReadArgs) {
    this.expression = expression
    this.decoded = decoded
    this.nullability = new PhpDtoNullability(modifiers)
  }

  toString(): string {
    return this.nullability.canBeNull
      ? `isset(${this.expression}) ? ${this.decoded} : null`
      : `${this.decoded}`
  }
}

/** The item that the function of an `array_map` reads: `$item`. */
export const ITEM = '$item'

type PhpDtoItemsReadArgs = {
  /** The array as `json_decode` gave it. */
  expression: Stringable
  /** The read of one item, from {@link ITEM}. */
  item: Stringable
  modifiers: Modifiers
}

/**
 * The read of the items of an array or of the values of a map. `array_map`
 * keeps the keys of a map.
 *
 * ```php
 * array_map(static fn (mixed $item): mixed => OrderItem::fromArray($item), $data['items'])
 * ```
 *
 * Items that `json_decode` gives in their PHP form need no function: the
 * array is read as it is.
 */
export class PhpDtoItemsRead {
  value: PhpDtoPlainRead | PhpDtoDecodedRead

  constructor({ expression, item, modifiers }: PhpDtoItemsReadArgs) {
    this.value = item instanceof PhpDtoPlainRead
      ? new PhpDtoPlainRead({ expression, modifiers })
      : new PhpDtoDecodedRead({
        expression,
        modifiers,
        decoded: new PhpDtoArrayMap({ expression, item }),
      })
  }

  toString(): string {
    return `${this.value}`
  }
}

type PhpDtoArrayMapArgs = {
  expression: Stringable
  item: Stringable
}

/** The call that reads each item of an array. */
class PhpDtoArrayMap {
  expression: Stringable
  item: Stringable

  constructor({ expression, item }: PhpDtoArrayMapArgs) {
    this.expression = expression
    this.item = item
  }

  toString(): string {
    return `array_map(static fn (mixed ${ITEM}): mixed => ${this.item}, ${this.expression})`
  }
}

/** The method that makes a generated class from the array of its JSON object. */
export const FROM_ARRAY = 'fromArray'

/** The method of PHP that gives the case of a backed enum for a value. */
export const FROM = 'from'

type PhpDtoDecodeCallArgs = {
  className: string
  /** {@link FROM_ARRAY} for a class, {@link FROM} for an enum. */
  method: string
  expression: Stringable
}

/**
 * The call that makes a class or a case of an enum from what `json_decode`
 * gave: `Address::fromArray($data['shipTo'])`, `OrderStatus::from($data['status'])`.
 */
export class PhpDtoDecodeCall {
  className: string
  method: string
  expression: Stringable

  constructor({ className, method, expression }: PhpDtoDecodeCallArgs) {
    this.className = className
    this.method = method
    this.expression = expression
  }

  toString(): string {
    return `${this.className}::${this.method}(${this.expression})`
  }
}

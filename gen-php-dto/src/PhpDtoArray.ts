import type { Modifiers } from '@skmtc/core/Modifiers'
import { nothing, Present } from '@skmtc/core/Nothing'
import type { OasArray } from '@skmtc/core/OasArray'
import type { Stringable } from '@skmtc/core/Stringable'
import { PhpDocList } from '@skmtc/lang-php/PhpDocType'
import { PhpSnippet } from '@skmtc/lang-php/PhpSnippet'
import { PhpVariable } from '@skmtc/lang-php/PhpVariable'
import { ITEM } from './base.ts'
import { type PhpDtoValue, toPhpDtoValue } from './PhpDto.ts'
import { PhpDtoNullable } from './PhpDtoNullable.ts'
import { PhpDtoItemsRead } from './PhpDtoRead.ts'
import type { PhpDtoValueArgs } from './types.ts'

/**
 * An array where a type is written: `array`, or `?array` where it can be
 * absent. PHP has one type for every array. The doc comment says what it
 * holds: `list<OrderItem>`, or `list<OrderItem>|null` where it can be
 * absent.
 *
 * ```php
 * array_values(array_map(static fn (mixed $item): OrderItem => OrderItem::from($item), $attributes['items']))
 * ```
 *
 * It is written as it is: `json_encode` writes a PHP list as a JSON array.
 */
export class PhpDtoArray extends PhpSnippet {
  type = 'array' as const
  /** Not a scalar: a union with this member is `mixed`. */
  scalar = nothing
  items: PhpDtoValue
  modifiers: Modifiers
  annotation: PhpDtoNullable
  doc: Present<PhpDtoNullable>
  read: PhpDtoItemsRead
  write: Stringable

  constructor(
    {
      context,
      generatorKey,
      destinationPath,
      schema,
      modifiers,
      expression,
      output,
      inPlace,
    }: PhpDtoValueArgs<OasArray>,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.modifiers = modifiers
    this.annotation = new PhpDtoNullable({ type: 'array', modifiers })

    this.items = toPhpDtoValue({
      context,
      destinationPath,
      schema: schema.items,
      required: true,
      expression: new PhpVariable(ITEM),
      inPlace,
    })

    this.doc = new Present(
      new PhpDtoNullable({
        type: new PhpDocList(this.items.doc.valueOr(this.items)),
        modifiers,
        union: true,
      }),
    )

    this.read = new PhpDtoItemsRead({
      expression,
      items: this.items,
      modifiers,
      list: true,
    })

    this.write = output
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

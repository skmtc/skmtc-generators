import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasArray } from '@skmtc/core/OasArray'
import { PhpDocList } from '@skmtc/lang-php/PhpDocType'
import { PhpSnippet } from '@skmtc/lang-php/PhpSnippet'
import { PhpVariable } from '@skmtc/lang-php/PhpVariable'
import { ITEM, ITEM_WORD } from './base.ts'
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
 * array_map(static fn (mixed $item): OrderItem => OrderItem::from($item), $attributes['items'])
 * ```
 */
export class PhpDtoArray extends PhpSnippet {
  type = 'array' as const
  items: PhpDtoValue
  modifiers: Modifiers
  annotation: PhpDtoNullable
  doc: PhpDtoNullable
  read: PhpDtoItemsRead

  constructor(
    {
      context,
      generatorKey,
      destinationPath,
      schema,
      modifiers,
      expression,
      inlineName,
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
      inlineName: inlineName.with(ITEM_WORD),
    })

    this.doc = new PhpDtoNullable({
      type: new PhpDocList(this.items.doc ?? this.items),
      modifiers,
      union: true,
    })

    this.read = new PhpDtoItemsRead({
      expression,
      items: this.items,
      modifiers,
    })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

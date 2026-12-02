import type { Stringable } from '@skmtc/core/Stringable'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasArray } from '@skmtc/core/OasArray'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { PhpSnippet } from '@skmtc/lang-php/PhpSnippet'
import { toPhpDtoDocValue, toPhpDtoTypeValue } from './PhpDto.ts'
import { PhpDtoNullable } from './PhpDtoNullable.ts'

type PhpDtoArrayArgs = {
  context: GenerateContextType
  destinationPath: string
  schema: OasArray
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

/**
 * An array where a type is written: `array`, or `?array` where it can be
 * absent. PHP has one type for every array. The doc comment says what it
 * holds: see {@link PhpDtoArrayDoc}.
 */
export class PhpDtoArray extends PhpSnippet {
  type = 'array' as const
  items: TypeSystemValue
  modifiers: Modifiers
  annotation: PhpDtoNullable

  constructor(
    { context, generatorKey, destinationPath, schema, modifiers }:
      PhpDtoArrayArgs,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.modifiers = modifiers
    this.annotation = new PhpDtoNullable({ type: 'array', modifiers })

    this.items = toPhpDtoTypeValue({
      destinationPath,
      schema: schema.items,
      required: true,
      context,
    })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

/**
 * An array in a doc comment: `list<OrderItem>`, or `list<OrderItem>|null`
 * where it can be absent. PHPStan, Psalm and an editor read it.
 */
export class PhpDtoArrayDoc extends PhpSnippet {
  annotation: PhpDtoNullable

  constructor(
    { context, generatorKey, destinationPath, schema, modifiers }:
      PhpDtoArrayArgs,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    const args = {
      destinationPath,
      schema: schema.items,
      required: true,
      context,
    }

    this.annotation = new PhpDtoNullable({
      type: new PhpDtoListType(
        toPhpDtoDocValue(args) ?? toPhpDtoTypeValue(args),
      ),
      modifiers,
      union: true,
    })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

/** The type of a list in a doc comment: `list<OrderItem>`. */
class PhpDtoListType {
  items: Stringable

  constructor(items: Stringable) {
    this.items = items
  }

  toString(): string {
    return `list<${this.items}>`
  }
}

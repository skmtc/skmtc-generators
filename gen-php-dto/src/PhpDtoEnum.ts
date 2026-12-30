import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import { type Maybe, nothing } from '@skmtc/core/Nothing'
import { PhpEnumCase, PhpEnumValue } from '@skmtc/lang-php/PhpEnumValue'
import { PhpCaseNames } from '@skmtc/lang-php/PhpNameScope'
import { PhpSnippet } from '@skmtc/lang-php/PhpSnippet'
import type { PhpDtoEnumDeclaration } from './base.ts'

type PhpDtoEnumArgs = {
  context: GenerateContextType
  generatorKey: GeneratorKey
  /** What `base.ts` read from the schema: the type of the values, and each value. */
  declaration: PhpDtoEnumDeclaration
}

/**
 * A string or an integer with an `enum`, as a backed enum is declared:
 * what follows `enum OrderStatus`.
 *
 * ```php
 * : string
 * {
 *     case Pending = 'pending';
 *     case Shipped = 'shipped';
 * }
 * ```
 *
 * PHP gives the enum `from`, which reads a value, and `json_encode`
 * writes a case as its value.
 *
 * Only a component is an enum. The parser makes each inline `enum` of two
 * values or more a component. An inline `enum` of one value stays a
 * `string` or an `int`.
 */
export class PhpDtoEnum extends PhpSnippet {
  // The doc comment above the declaration: PHP's definition reads it here.
  description: Maybe<string>
  value: PhpEnumValue

  constructor({ context, generatorKey, declaration }: PhpDtoEnumArgs) {
    super({
      context,
      generatorKey,
      stackTrail: declaration.schema.stackTrail.clone(),
    })

    this.description = declaration.description

    // Two values can give one name: `in-transit` and `in_transit`.
    const names = new PhpCaseNames()

    this.value = new PhpEnumValue({
      backing: declaration.backing,
      cases: declaration.members.map(({ text, value }) =>
        new PhpEnumCase({
          name: names.claim(text),
          value,
          description: nothing,
        })
      ),
    })
  }

  override toString(): string {
    return `${this.value}`
  }
}

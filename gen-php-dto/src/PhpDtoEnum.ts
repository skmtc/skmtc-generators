import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { OasString } from '@skmtc/core/OasString'
import { PhpEnumCase, PhpEnumValue } from '@skmtc/lang-php/PhpEnumValue'
import { PhpCaseNames } from '@skmtc/lang-php/PhpNameScope'
import { PhpSnippet } from '@skmtc/lang-php/PhpSnippet'
import { PhpString } from '@skmtc/lang-php/PhpString'

type PhpDtoEnumArgs = {
  context: GenerateContextType
  schema: OasString
  generatorKey: GeneratorKey
}

/**
 * A string with an enum, as a backed enum is declared: what follows
 * `enum OrderStatus`.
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
 */
export class PhpDtoEnum extends PhpSnippet {
  // The doc comment above the declaration: PHP's definition reads it here.
  description: string | undefined
  value: PhpEnumValue

  constructor({ context, schema, generatorKey }: PhpDtoEnumArgs) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.description = schema.description

    // Two values can give one name: `in-transit` and `in_transit`.
    const names = new PhpCaseNames()

    this.value = new PhpEnumValue({
      backing: 'string',
      // `null` is a member of an OpenAPI 3.1 enum. It is not a string.
      cases: (schema.enums ?? []).filter((value) => value !== null).map((
        value,
      ) =>
        new PhpEnumCase({
          name: names.claim(value),
          value: new PhpString(value),
        })
      ),
    })
  }

  override toString(): string {
    return `${this.value}`
  }
}

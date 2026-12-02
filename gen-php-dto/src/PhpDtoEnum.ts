import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasInteger } from '@skmtc/core/OasInteger'
import type { OasString } from '@skmtc/core/OasString'
import type { Stringable } from '@skmtc/core/Stringable'
import { createEnum } from '@skmtc/lang-php/createIdentifier'
import { PhpEnumCase, PhpEnumValue } from '@skmtc/lang-php/PhpEnumValue'
import { PhpCaseNames } from '@skmtc/lang-php/PhpNameScope'
import { PhpSnippet } from '@skmtc/lang-php/PhpSnippet'
import { type PhpDtoEnumDeclaration, PhpDtoInlineIdentity } from './base.ts'
import { PhpDtoInline } from './PhpDtoInline.ts'
import type { PhpDtoNullable } from './PhpDtoNullable.ts'
import type { PhpDtoDecodedRead } from './PhpDtoRead.ts'
import type { PhpDtoValueArgs } from './types.ts'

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
 */
export class PhpDtoEnum extends PhpSnippet {
  // The doc comment above the declaration: PHP's definition reads it here.
  description: string | undefined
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
        new PhpEnumCase({ name: names.claim(text), value })
      ),
    })
  }

  override toString(): string {
    return `${this.value}`
  }
}

type PhpDtoInlineEnumArgs = PhpDtoValueArgs<OasString | OasInteger> & {
  declaration: PhpDtoEnumDeclaration
}

/**
 * An inline string or integer with an `enum`: a backed enum declared in a
 * file of its own, and where a type is written, the name of that enum
 * (`?OrderStatus` where it can be absent).
 *
 * ```php
 * OrderStatus::from($attributes['status'])
 * ```
 *
 * `from` throws a `ValueError` for a value that the enum has no case for.
 */
export class PhpDtoInlineEnum extends PhpSnippet {
  type = 'enum' as const
  /** Not a scalar: a union with this member is `mixed`. */
  scalar = undefined
  modifiers: Modifiers
  inline: PhpDtoInline
  annotation: PhpDtoNullable
  /** The PHP type says all there is. */
  doc = undefined
  read: PhpDtoDecodedRead
  write: Stringable

  constructor(
    {
      context,
      generatorKey,
      destinationPath,
      schema,
      declaration,
      modifiers,
      expression,
      output,
      inlineName,
    }: PhpDtoInlineEnumArgs,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    const identity = new PhpDtoInlineIdentity({ context, inlineName })

    this.inline = new PhpDtoInline({
      context,
      generatorKey,
      destinationPath,
      identity,
      identifier: createEnum(identity.name),
      value: new PhpDtoEnum({ context, generatorKey, declaration }),
      stackTrail: schema.stackTrail,
      modifiers,
      expression,
    })

    this.modifiers = modifiers
    this.annotation = this.inline.annotation
    this.read = this.inline.read
    this.write = output
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

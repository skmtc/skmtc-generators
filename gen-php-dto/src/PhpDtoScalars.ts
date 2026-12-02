import type { CustomValue } from '@skmtc/core/CustomValue'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasBoolean } from '@skmtc/core/OasBoolean'
import type { OasInteger } from '@skmtc/core/OasInteger'
import type { OasNumber } from '@skmtc/core/OasNumber'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { OasString } from '@skmtc/core/OasString'
import { PhpSnippet } from '@skmtc/lang-php/PhpSnippet'
import { PhpDtoNullable } from './PhpDtoNullable.ts'
import { PhpDtoPlainRead } from './PhpDtoRead.ts'
import type { PhpDtoValueArgs } from './types.ts'

/**
 * A string where a type is written: `string`, or `?string` where it can
 * be absent. A string with a format is a `string` too: `json_decode`
 * gives one, and `json_encode` writes one.
 *
 * An inline enum is a `string`: its values have no enum of their own. A
 * component that is an enum has one: see `PhpDtoEnum`.
 */
export class PhpDtoString extends PhpSnippet {
  type = 'string' as const
  // format + enums are part of the TypeSystemString contract peers rely on.
  format: string | undefined
  enums: string[] | (string | null)[] | undefined
  modifiers: Modifiers
  annotation: PhpDtoNullable
  /** The PHP type says all there is. */
  doc = undefined
  read: PhpDtoPlainRead

  constructor(
    { context, schema, modifiers, generatorKey, expression }: PhpDtoValueArgs<
      OasString
    >,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.format = schema.format
    this.enums = schema.enums
    this.modifiers = modifiers
    this.annotation = new PhpDtoNullable({ type: 'string', modifiers })
    this.read = new PhpDtoPlainRead({ expression, modifiers })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

/** A number: `float`. PHP reads a whole number of the JSON into a `float` property. */
export class PhpDtoNumber extends PhpSnippet {
  type = 'number' as const
  modifiers: Modifiers
  annotation: PhpDtoNullable
  doc = undefined
  read: PhpDtoPlainRead

  constructor(
    { context, schema, modifiers, generatorKey, expression }: PhpDtoValueArgs<
      OasNumber
    >,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.modifiers = modifiers
    this.annotation = new PhpDtoNullable({ type: 'float', modifiers })
    this.read = new PhpDtoPlainRead({ expression, modifiers })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

/** An integer: `int`, which has 64 bits on a 64-bit build of PHP. */
export class PhpDtoInteger extends PhpSnippet {
  type = 'integer' as const
  modifiers: Modifiers
  annotation: PhpDtoNullable
  doc = undefined
  read: PhpDtoPlainRead

  constructor(
    { context, schema, modifiers, generatorKey, expression }: PhpDtoValueArgs<
      OasInteger
    >,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.modifiers = modifiers
    this.annotation = new PhpDtoNullable({ type: 'int', modifiers })
    this.read = new PhpDtoPlainRead({ expression, modifiers })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

/** A boolean: `bool`. */
export class PhpDtoBoolean extends PhpSnippet {
  type = 'boolean' as const
  modifiers: Modifiers
  annotation: PhpDtoNullable
  doc = undefined
  read: PhpDtoPlainRead

  constructor(
    { context, schema, modifiers, generatorKey, expression }: PhpDtoValueArgs<
      OasBoolean
    >,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.modifiers = modifiers
    this.annotation = new PhpDtoNullable({ type: 'bool', modifiers })
    this.read = new PhpDtoPlainRead({ expression, modifiers })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

/**
 * A schema that says nothing about its value: `mixed`. It never throws.
 * `null` is a value of `mixed`, so it has no `?`.
 */
export class PhpDtoUnknown extends PhpSnippet {
  type = 'unknown' as const
  doc = undefined
  read: PhpDtoPlainRead

  constructor(
    { context, generatorKey, schema, modifiers, expression }: PhpDtoValueArgs<
      OasSchema | OasRef<'schema'>
    >,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.read = new PhpDtoPlainRead({ expression, modifiers })
  }

  override toString(): string {
    return 'mixed'
  }
}

/** No value: `null`. */
export class PhpDtoVoid extends PhpSnippet {
  type = 'void' as const
  doc = undefined
  read: PhpDtoPlainRead

  constructor(
    { context, generatorKey, modifiers, expression }: PhpDtoValueArgs<unknown>,
  ) {
    super({ context, generatorKey })

    this.read = new PhpDtoPlainRead({ expression, modifiers })
  }

  override toString(): string {
    return 'null'
  }
}

/**
 * A value that another generator gave in place of a schema. It renders
 * itself, and its value is read as `json_decode` gave it.
 */
export class PhpDtoCustom extends PhpSnippet {
  type = 'custom' as const
  value: CustomValue
  doc = undefined
  read: PhpDtoPlainRead

  constructor(
    { context, generatorKey, schema, modifiers, expression }: PhpDtoValueArgs<
      CustomValue
    >,
  ) {
    super({ context, generatorKey })

    this.value = schema
    this.read = new PhpDtoPlainRead({ expression, modifiers })
  }

  override toString(): string {
    return `${this.value}`
  }
}

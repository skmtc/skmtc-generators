import type { CustomValue } from '@skmtc/core/CustomValue'
import type { Modifiers } from '@skmtc/core/Modifiers'
import { type Maybe, nothing, Present } from '@skmtc/core/Nothing'
import type { OasBoolean } from '@skmtc/core/OasBoolean'
import type { OasInteger } from '@skmtc/core/OasInteger'
import type { OasNumber } from '@skmtc/core/OasNumber'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { OasString } from '@skmtc/core/OasString'
import type { Stringable } from '@skmtc/core/Stringable'
import { PhpSnippet } from '@skmtc/lang-php/PhpSnippet'
import { PhpDtoNullable } from './PhpDtoNullable.ts'
import { PhpDtoPlainRead } from './PhpDtoRead.ts'
import type { PhpDtoValueArgs } from './types.ts'

/**
 * A string where a type is written: `string`, or `?string` where it can
 * be absent. A string with a format is a `string` too: `json_decode`
 * gives one, and `json_encode` writes one.
 *
 * An inline string with an `enum` of one value is a `string` too. A
 * component that has an `enum` is a backed enum: see `PhpDtoEnum`.
 */
export class PhpDtoString extends PhpSnippet {
  type = 'string' as const
  /** The PHP type with no `?`. A union of scalars names it. */
  scalar = new Present('string')
  // format + enums are part of the TypeSystemString contract peers rely on.
  format: Maybe<string>
  enums: Maybe<string[] | (string | null)[]>
  modifiers: Modifiers
  annotation: PhpDtoNullable
  /** The PHP type says all there is. */
  doc = nothing
  read: PhpDtoPlainRead
  write: Stringable

  constructor(
    { context, schema, modifiers, generatorKey, expression, output }:
      PhpDtoValueArgs<OasString>,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.format = schema.format
    this.enums = schema.enums
    this.modifiers = modifiers
    this.annotation = new PhpDtoNullable({ type: this.scalar, modifiers })
    this.read = new PhpDtoPlainRead({ expression, modifiers })
    this.write = output
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

/** A number: `float`. PHP reads a whole number of the JSON into a `float` property. */
export class PhpDtoNumber extends PhpSnippet {
  type = 'number' as const
  /** The PHP type with no `?`. A union of scalars names it. */
  scalar = new Present('float')
  modifiers: Modifiers
  annotation: PhpDtoNullable
  doc = nothing
  read: PhpDtoPlainRead
  write: Stringable

  constructor(
    { context, schema, modifiers, generatorKey, expression, output }:
      PhpDtoValueArgs<OasNumber>,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.modifiers = modifiers
    this.annotation = new PhpDtoNullable({ type: this.scalar, modifiers })
    this.read = new PhpDtoPlainRead({ expression, modifiers })
    this.write = output
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

/**
 * An integer: `int`, which has 64 bits on a 64-bit build of PHP. An inline
 * integer with an `enum` of one value is an `int` too. A component that
 * has an `enum` is a backed enum: see `PhpDtoEnum`.
 */
export class PhpDtoInteger extends PhpSnippet {
  type = 'integer' as const
  /** The PHP type with no `?`. A union of scalars names it. */
  scalar = new Present('int')
  modifiers: Modifiers
  annotation: PhpDtoNullable
  doc = nothing
  read: PhpDtoPlainRead
  write: Stringable

  constructor(
    { context, schema, modifiers, generatorKey, expression, output }:
      PhpDtoValueArgs<OasInteger>,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.modifiers = modifiers
    this.annotation = new PhpDtoNullable({ type: this.scalar, modifiers })
    this.read = new PhpDtoPlainRead({ expression, modifiers })
    this.write = output
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

/** A boolean: `bool`. */
export class PhpDtoBoolean extends PhpSnippet {
  type = 'boolean' as const
  /** The PHP type with no `?`. A union of scalars names it. */
  scalar = new Present('bool')
  modifiers: Modifiers
  annotation: PhpDtoNullable
  doc = nothing
  read: PhpDtoPlainRead
  write: Stringable

  constructor(
    { context, schema, modifiers, generatorKey, expression, output }:
      PhpDtoValueArgs<OasBoolean>,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.modifiers = modifiers
    this.annotation = new PhpDtoNullable({ type: this.scalar, modifiers })
    this.read = new PhpDtoPlainRead({ expression, modifiers })
    this.write = output
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

/**
 * A schema that says nothing about its value: `mixed`. It never throws.
 * `null` is a value of `mixed`, so it has no `?`.
 *
 * The router also writes it for a `$ref` that closes a cycle of
 * components with no declaration: an array that holds itself has no PHP
 * type that ends.
 */
export class PhpDtoUnknown extends PhpSnippet {
  type = 'unknown' as const
  /** Not a scalar: a union with this member is `mixed`. */
  scalar = nothing
  doc = nothing
  read: PhpDtoPlainRead
  write: Stringable

  constructor(
    { context, generatorKey, schema, modifiers, expression, output }:
      PhpDtoValueArgs<OasSchema | OasRef<'schema'>>,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.read = new PhpDtoPlainRead({ expression, modifiers })
    this.write = output
  }

  override toString(): string {
    return 'mixed'
  }
}

/** No value: `null`. */
export class PhpDtoVoid extends PhpSnippet {
  type = 'void' as const
  /** Not a scalar: a union with this member is `mixed`. */
  scalar = nothing
  doc = nothing
  read: PhpDtoPlainRead
  write: Stringable

  constructor(
    { context, generatorKey, modifiers, expression, output }: PhpDtoValueArgs<
      unknown
    >,
  ) {
    super({ context, generatorKey })

    this.read = new PhpDtoPlainRead({ expression, modifiers })
    this.write = output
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
  /** Not a scalar: a union with this member is `mixed`. */
  scalar = nothing
  value: CustomValue
  doc = nothing
  read: PhpDtoPlainRead
  write: Stringable

  constructor(
    { context, generatorKey, schema, modifiers, expression, output }:
      PhpDtoValueArgs<CustomValue>,
  ) {
    super({ context, generatorKey })

    this.value = schema
    this.read = new PhpDtoPlainRead({ expression, modifiers })
    this.write = output
  }

  override toString(): string {
    return `${this.value}`
  }
}

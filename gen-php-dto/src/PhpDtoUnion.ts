import { List } from '@skmtc/core/List'
import type { Modifiers } from '@skmtc/core/Modifiers'
import { type Maybe, nothing } from '@skmtc/core/Nothing'
import type { OasDiscriminator } from '@skmtc/core/OasDiscriminator'
import { OasObject } from '@skmtc/core/OasObject'
import type { OasRef } from '@skmtc/core/OasRef'
import { OasString } from '@skmtc/core/OasString'
import type { OasUnion } from '@skmtc/core/OasUnion'
import type { Stringable } from '@skmtc/core/Stringable'
import { PhpArrayAccess } from '@skmtc/lang-php/PhpAccess'
import { PhpNew } from '@skmtc/lang-php/PhpCall'
import {
  PhpMatch,
  PhpMatchArm,
  PhpOrNull,
  PhpThrow,
} from '@skmtc/lang-php/PhpExpression'
import { PhpSnippet } from '@skmtc/lang-php/PhpSnippet'
import { PhpString } from '@skmtc/lang-php/PhpString'
import { toUnknownTagMessage, UNEXPECTED_VALUE } from './base.ts'
import { type PhpDtoValue, toPhpDtoValue } from './PhpDto.ts'
import { PhpDtoNullable } from './PhpDtoNullable.ts'
import { PhpDtoDecodedRead, PhpDtoPlainRead } from './PhpDtoRead.ts'
import { PhpDtoRef } from './PhpDtoRef.ts'
import type { PhpDtoValueArgs } from './types.ts'

/**
 * A `oneOf` or an `anyOf` where a type is written. It has three forms:
 *
 * - With a discriminator, and each member a `$ref` to a class: the union
 *   of the classes (`Cat|Dog`), read with a `match` on the discriminator.
 * - Each member a scalar: the union of the scalars (`string|int`), read as
 *   `json_decode` gave it.
 * - Any other: `mixed`. The JSON does not say which member a value is.
 *
 * `json_encode` writes the value back in each form.
 */
export class PhpDtoUnion extends PhpSnippet {
  type = 'union' as const
  /** Not a scalar: a union in a union is `mixed`. */
  scalar = nothing
  // The two fields of the TypeSystemUnion contract that peers read. The
  // discriminator is `nothing` for a union that has none.
  members: PhpDtoValue[]
  discriminator: Maybe<string>
  modifiers: Modifiers
  form: PhpDtoTaggedUnion | PhpDtoScalarUnion | PhpDtoOpenUnion
  /** The PHP type says all there is. */
  doc = nothing
  read: PhpDtoDecodedRead | PhpDtoPlainRead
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
    }: PhpDtoValueArgs<OasUnion>,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    // Each member is read from the value of the union itself.
    this.members = schema.members.map((member) =>
      toPhpDtoValue({
        context,
        destinationPath,
        schema: member,
        required: true,
        expression,
        inPlace,
      })
    )

    const classes = this.members.filter((member) => member instanceof PhpDtoRef)
    const scalars = this.members.map((member) => member.scalar)
    const args = { modifiers, expression }

    this.discriminator = schema.discriminator.map(({ propertyName }) => propertyName)

    this.modifiers = modifiers

    this.form = schema.discriminator
      .map((discriminator) =>
        classes.length === this.members.length
          ? new PhpDtoTaggedUnion({ ...args, members: classes, discriminator })
          : nothing
      )
      .valueOrElse(() => new PhpDtoUntaggedUnion({ ...args, scalars }).form)

    this.read = this.form.read
    this.write = output
  }

  override toString(): string {
    return `${this.form}`
  }
}

type PhpDtoUnionArgs = {
  modifiers: Modifiers
  /** The value as `json_decode` gave it. */
  expression: Stringable
}

type PhpDtoMemberTagsArgs = {
  ref: OasRef<'schema'>
  discriminator: OasDiscriminator
}

/**
 * The values of the discriminator that say a value is one member. The
 * `mapping` of the discriminator names a schema by its pointer or by its
 * name. A member that no entry names has the values that it allows for
 * the property itself (`kind: { enum: ['cat'] }`). With neither, it has
 * its name as its value, as OpenAPI has it.
 *
 * The parser makes an inline member a component with a name from its
 * place (`Pet_oneOf_0`), which no JSON has as a value. So the values of
 * the member come before that name.
 */
class PhpDtoMemberTags {
  tags: string[]

  constructor({ ref, discriminator }: PhpDtoMemberTagsArgs) {
    const { propertyName, mapping } = discriminator

    const mapped = Object.entries(mapping)
      .filter(([, target]) => target === ref.$ref || target === ref.refName)
      .map(([tag]) => tag)

    const target = ref.resolve()

    const property = target instanceof OasObject
      ? target.properties[propertyName]?.resolve()
      : undefined

    const own = property instanceof OasString
      ? property.enums
        .map((values: (string | null)[]) => values.filter((value) => value !== null))
        .valueOr([])
      : []

    this.tags = [mapped, own, [ref.refName]].find((tags) => tags.length > 0) ?? []
  }
}

type PhpDtoTaggedUnionArgs = PhpDtoUnionArgs & {
  members: PhpDtoRef[]
  discriminator: OasDiscriminator
}

/**
 * A union whose discriminator says which class a value is: the union of
 * the classes, or `Cat|Dog|null` where it can be absent.
 *
 * ```php
 * match ($attributes['pet']['kind'] ?? null) {
 *     'cat' => Cat::from($attributes['pet']),
 *     'dog' => Dog::from($attributes['pet']),
 *     default => throw new \UnexpectedValueException('Unknown kind'),
 * }
 * ```
 *
 * A `match` with no `default` arm throws an `\UnhandledMatchError`, which
 * a `catch (\Exception)` does not catch.
 */
class PhpDtoTaggedUnion {
  annotation: PhpDtoNullable
  read: PhpDtoDecodedRead

  constructor(
    { members, discriminator, modifiers, expression }: PhpDtoTaggedUnionArgs,
  ) {
    const { propertyName } = discriminator

    this.annotation = new PhpDtoNullable({
      type: new List(members.map((member) => member.name), '|'),
      modifiers,
      union: true,
    })

    this.read = new PhpDtoDecodedRead({
      expression,
      modifiers,
      decoded: new PhpMatch({
        subject: new PhpOrNull(
          new PhpArrayAccess({ array: expression, key: propertyName }),
        ),
        arms: [
          ...members.flatMap((member) =>
            new PhpDtoMemberTags({ ref: member.ref, discriminator }).tags.map((tag) =>
              new PhpMatchArm({
                pattern: new PhpString(tag),
                value: member.read,
              })
            )
          ),
          new PhpMatchArm({
            value: new PhpThrow(
              new PhpNew({
                className: UNEXPECTED_VALUE,
                arguments: [new PhpString(toUnknownTagMessage(propertyName))],
              }),
            ),
          }),
        ],
      }),
    })
  }

  toString(): string {
    return `${this.annotation}`
  }
}

type PhpDtoUntaggedUnionArgs = PhpDtoUnionArgs & {
  /** The PHP type of each member that is a scalar, and `nothing` for a member that is not. */
  scalars: Maybe<string>[]
}

/**
 * The form of a union with no discriminator to read: the union of the
 * scalars when each member is one, and `mixed` for any other.
 */
class PhpDtoUntaggedUnion {
  form: PhpDtoScalarUnion | PhpDtoOpenUnion

  constructor({ scalars, modifiers, expression }: PhpDtoUntaggedUnionArgs) {
    const types = Array.from(
      new Set(scalars.flatMap((scalar) => scalar.map((type) => [type]).valueOr([]))),
    )

    this.form = types.length === 0 || scalars.some((scalar) => scalar.isNothing())
      ? new PhpDtoOpenUnion({ modifiers, expression })
      : new PhpDtoScalarUnion({ types, modifiers, expression })
  }
}

type PhpDtoScalarUnionArgs = PhpDtoUnionArgs & {
  /** The PHP type of each member, each one once. */
  types: string[]
}

/**
 * A union of scalars: `string|int`, or `string|int|null` where it can be
 * absent. `json_decode` gives each member in its PHP form, so the value is
 * read as it is.
 */
class PhpDtoScalarUnion {
  annotation: PhpDtoNullable
  read: PhpDtoPlainRead

  constructor({ types, modifiers, expression }: PhpDtoScalarUnionArgs) {
    this.annotation = new PhpDtoNullable({
      type: new List(types, '|'),
      modifiers,
      union: true,
    })

    this.read = new PhpDtoPlainRead({ expression, modifiers })
  }

  toString(): string {
    return `${this.annotation}`
  }
}

/**
 * A union that the JSON does not tell the members of: `mixed`, the value
 * as `json_decode` gave it. The caller reads the value into the member it
 * expects (`Cat::from($pet->owner)`).
 *
 * `null` is a value of `mixed`, so it has no `?`.
 */
class PhpDtoOpenUnion {
  read: PhpDtoPlainRead

  constructor({ modifiers, expression }: PhpDtoUnionArgs) {
    this.read = new PhpDtoPlainRead({ expression, modifiers })
  }

  toString(): string {
    return 'mixed'
  }
}

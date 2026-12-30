import { toModelGeneratorKey } from '@skmtc/core/GeneratorKeys'
import { toModelRef } from '@skmtc/core/ModelDriver'
import type { Modifiers } from '@skmtc/core/Modifiers'
import { nothing } from '@skmtc/core/Nothing'
import type { OasRef } from '@skmtc/core/OasRef'
import type { Stringable } from '@skmtc/core/Stringable'
import { PhpStaticCall } from '@skmtc/lang-php/PhpCall'
import { PhpSnippet } from '@skmtc/lang-php/PhpSnippet'
import { FROM, GENERATOR_ID } from './base.ts'
import { PhpDtoNullable } from './PhpDtoNullable.ts'
import { PhpDtoProjection } from './PhpDtoProjection.ts'
import { PhpDtoDecodedRead } from './PhpDtoRead.ts'
import type { PhpDtoValueArgs } from './types.ts'

/**
 * A `$ref` to a class or an enum where a type is written: the name of the
 * model, or `?Address` where it can be absent.
 *
 * ```php
 * Address::from($attributes['shipTo'])
 * OrderStatus::from($attributes['status'])
 * ```
 *
 * A cache hit reuses the model, and a miss builds it. A reference back to
 * a model that is being built gives its name too: PHP finds a class when
 * the code runs, so a class refers to itself with no other form.
 *
 * The files of one folder are one namespace, so the name needs no `use`
 * line. The engine registers the import, and the file writes a `use` line
 * for a model in another namespace.
 *
 * `from` of an enum throws a `ValueError` for a value that the enum has
 * no case for.
 */
export class PhpDtoRef extends PhpSnippet {
  type = 'ref' as const
  /** Not a scalar: a union with this member is `mixed`. */
  scalar = nothing
  /** The `$ref`, as the document writes it. A discriminator names its target. */
  ref: OasRef<'schema'>
  modifiers: Modifiers
  name: string
  annotation: PhpDtoNullable
  /** The PHP type says all there is. */
  doc = nothing
  read: PhpDtoDecodedRead
  write: Stringable

  constructor(
    { context, schema: ref, destinationPath, modifiers, expression, output }:
      PhpDtoValueArgs<OasRef<'schema'>>,
  ) {
    super({
      context,
      generatorKey: toModelGeneratorKey({
        generatorId: GENERATOR_ID,
        ref,
        variant: 'main',
      }),
      stackTrail: ref.stackTrail.clone(),
    })

    this.name = toModelRef({
      context,
      ref,
      destinationPath,
      projection: PhpDtoProjection,
      variant: 'main',
    }).settings.identifier.name

    this.ref = ref
    this.modifiers = modifiers
    this.write = output
    this.annotation = new PhpDtoNullable({ type: this.name, modifiers })

    this.read = new PhpDtoDecodedRead({
      expression,
      modifiers,
      decoded: new PhpStaticCall({
        className: this.name,
        method: FROM,
        arguments: [expression],
      }),
    })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

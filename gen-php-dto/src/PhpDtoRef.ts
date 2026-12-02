// No own-path export in core: toModelRef.
import { toModelRef } from '@skmtc/core'
import type { Stringable } from '@skmtc/core/dsl'
import type { GenerateContextType } from '@skmtc/core/generate'
import { toModelGeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasRef } from '@skmtc/core/oas'
import { isPhpIdentifier } from '@skmtc/lang-php/PhpIdentifier'
import { PhpSnippet } from '@skmtc/lang-php/PhpSnippet'
import { GENERATOR_ID } from './base.ts'
import { PhpDtoNullable } from './PhpDtoNullable.ts'
import { PhpDtoProjection } from './PhpDtoProjection.ts'
import {
  FROM,
  FROM_ARRAY,
  PhpDtoDecodeCall,
  PhpDtoDecodedRead,
} from './PhpDtoRead.ts'

type PhpDtoRefArgs = {
  context: GenerateContextType
  destinationPath: string
  modifiers: Modifiers
  ref: OasRef<'schema'>
}

/**
 * What a `$ref` to a model with a declaration gives to the type and to the
 * read of the reference: the name of the model, the method that makes it,
 * and whether it can be `null`.
 *
 * A cache hit reuses the model, and a miss builds it. A reference back to
 * a model that is being built gives its name too: PHP finds a class when
 * the code runs, so a class refers to itself with no other form.
 */
class PhpDtoReference {
  name: string
  method: string
  modifiers: Modifiers

  constructor({ context, ref, destinationPath, modifiers }: PhpDtoRefArgs) {
    const { identifier } = toModelRef({
      context,
      ref,
      destinationPath,
      projection: PhpDtoProjection,
      variant: 'main',
    }).settings

    this.name = identifier.name

    this.method = isPhpIdentifier(identifier) && identifier.type === 'enum'
      ? FROM
      : FROM_ARRAY

    // A component can say `nullable` itself. A class has no place for
    // that, so each reference to the component says it.
    const target = context.resolveSchemaRefOnce(ref)

    this.modifiers = {
      ...modifiers,
      nullable: modifiers.nullable === true ||
        ('nullable' in target && target.nullable === true),
    }
  }
}

/**
 * A `$ref` to a class or an enum where a type is written: the name of the
 * model, or `?Address` where it can be absent.
 *
 * The files of one folder are one namespace, so the name needs no `use`
 * line. The engine registers the import, and the file writes a `use` line
 * for a model in another namespace.
 */
export class PhpDtoRef extends PhpSnippet {
  type = 'ref' as const
  modifiers: Modifiers
  name: string
  annotation: PhpDtoNullable

  constructor({ context, ref, destinationPath, modifiers }: PhpDtoRefArgs) {
    super({
      context,
      generatorKey: toModelGeneratorKey({
        generatorId: GENERATOR_ID,
        ref,
        variant: 'main',
      }),
      stackTrail: ref.stackTrail.clone(),
    })

    const reference = new PhpDtoReference({
      context,
      ref,
      destinationPath,
      modifiers,
    })

    this.name = reference.name
    this.modifiers = reference.modifiers
    this.annotation = new PhpDtoNullable({
      type: reference.name,
      modifiers: reference.modifiers,
    })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

type PhpDtoRefReadArgs = PhpDtoRefArgs & {
  /** The value as `json_decode` gave it. */
  expression: Stringable
}

/**
 * The read of a `$ref` to a class or an enum:
 * `Address::fromArray($data['shipTo'])`, `OrderStatus::from($data['status'])`.
 *
 * `from` throws a `ValueError` for a value that the enum has no case for.
 */
export class PhpDtoRefRead extends PhpSnippet {
  value: PhpDtoDecodedRead

  constructor(
    { context, ref, destinationPath, modifiers, expression }: PhpDtoRefReadArgs,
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

    const reference = new PhpDtoReference({
      context,
      ref,
      destinationPath,
      modifiers,
    })

    this.value = new PhpDtoDecodedRead({
      expression,
      modifiers: reference.modifiers,
      decoded: new PhpDtoDecodeCall({
        className: reference.name,
        method: reference.method,
        expression,
      }),
    })
  }

  override toString(): string {
    return `${this.value}`
  }
}

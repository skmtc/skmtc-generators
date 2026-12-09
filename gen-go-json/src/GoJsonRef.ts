import { toModelGeneratorKey } from '@skmtc/core/GeneratorKeys'
import { toModelRef } from '@skmtc/core/ModelDriver'
import { GoSnippet, isGoIdentifier } from '@skmtc/lang-go'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { Modifiers } from '@skmtc/core/Modifiers'
import { Maybe, nothing } from '@skmtc/core/Nothing'
import type { OasRef } from '@skmtc/core/OasRef'
import { FORMAT_TYPES } from './base.ts'
import { GoJsonOptional } from './GoJsonOptional.ts'
import { GoJsonProjection } from './GoJsonProjection.ts'
import { goJsonEntry } from './mod.ts'

type GoJsonRefArgs = {
  context: GenerateContextType
  destinationPath: string
  modifiers: Modifiers
  ref: OasRef<'schema'>
}

/**
 * A `$ref` where a type is written: the name of the model, or a pointer
 * to it.
 *
 * The kind of the model's declaration says which:
 *
 * - A type of its own (a struct, an enum, a scalar) is a pointer where the
 *   value can be absent, and inside a cycle: a struct cannot hold itself,
 *   and holds a pointer to itself.
 * - An alias names a type that can be `nil` (a slice, a map, `any`), and
 *   is never a pointer. An alias of `time.Time` is the exception: it is a
 *   pointer where the value can be absent, as a number is.
 *
 * The files of one folder are one Go package, so the name needs no
 * import.
 */
export class GoJsonRef extends GoSnippet {
  type = 'ref' as const
  modifiers: Modifiers
  name: string
  annotation: GoJsonOptional | string

  constructor({ context, ref, destinationPath, modifiers }: GoJsonRefArgs) {
    super({
      context,
      generatorKey: toModelGeneratorKey({
        generatorId: goJsonEntry.id,
        ref,
        variant: 'main',
      }),
      stackTrail: ref.stackTrail.clone(),
    })

    // A cache hit reuses the model, and a miss builds it. A reference
    // back to a model that is being built comes out `suspended`; any
    // other reference inside a cycle comes out `inCycle`.
    const modelRef = toModelRef({
      context,
      ref,
      destinationPath,
      projection: GoJsonProjection,
      variant: 'main',
    })

    const { identifier } = modelRef.settings

    this.name = identifier.name

    // A component can say `nullable` itself. A type has no place for
    // that, so each reference to the component says it.
    const target = context.resolveSchemaRefOnce(ref)

    this.modifiers = {
      ...modifiers,
      nullable: modifiers.nullable === true ||
        ('nullable' in target && target.nullable === true),
    }

    // An alias of a type that can be `nil` is never a pointer. An alias of
    // `time.Time` is a pointer where the value can be absent.
    // A target that is a reference holds the format that the document
    // gives next to it.
    const targetFormat: Maybe<string> = target.isRef()
      ? Maybe.fromUndefined(target.format)
      : 'format' in target
      ? target.format
      : nothing
    // A format with no entry in `FORMAT_TYPES` is nilable, as no format is.
    const nilable = targetFormat
      .map((format) => Maybe.fromUndefined(FORMAT_TYPES.get(format)?.nilable))
      .valueOr(true)

    const isNilable = isGoIdentifier(identifier) && identifier.type === 'alias' &&
      nilable

    this.annotation = isNilable
      ? this.name
      : new GoJsonOptional({
        type: this.name,
        modifiers: this.modifiers,
        inCycle: modelRef.suspended || modelRef.inCycle,
      })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

type GoJsonDeclaredRefArgs = {
  context: GenerateContextType
  destinationPath: string
  modifiers: Modifiers
  ref: OasRef<'schema'>
}

/**
 * A `$ref` where it is declared: a component that is another component.
 * It renders the name of the target, which the new type or alias is made
 * from: `type Animal Pet`.
 */
export class GoJsonDeclaredRef extends GoSnippet {
  type = 'ref' as const
  modifiers: Modifiers
  name: string

  constructor(
    { context, ref, destinationPath, modifiers }: GoJsonDeclaredRefArgs,
  ) {
    super({
      context,
      generatorKey: toModelGeneratorKey({
        generatorId: goJsonEntry.id,
        ref,
        variant: 'main',
      }),
      stackTrail: ref.stackTrail.clone(),
    })

    this.modifiers = modifiers

    this.name = toModelRef({
      context,
      ref,
      destinationPath,
      projection: GoJsonProjection,
      variant: 'main',
    }).settings.identifier.name
  }

  override toString(): string {
    return this.name
  }
}

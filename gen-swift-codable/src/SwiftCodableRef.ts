// No own-path export in core for toModelRef.
import { toModelRef } from '@skmtc/core'
import { toModelGeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasRef } from '@skmtc/core/oas'
import { SwiftSnippet } from '@skmtc/lang-swift/SwiftSnippet'
import { INDIRECT } from './base.ts'
import { SwiftCodableOptional } from './SwiftCodableOptional.ts'
import { SwiftCodableProjection } from './SwiftCodableProjection.ts'
import { swiftCodableEntry } from './mod.ts'

type SwiftCodableRefArgs = {
  context: GenerateContextType
  destinationPath: string
  modifiers: Modifiers
  ref: OasRef<'schema'>
  /** Whether a struct stores the value in place, as the type of a property. */
  stored: boolean
}

/**
 * A `$ref` where a type is written: the name of the model.
 *
 * A Swift struct cannot hold itself. A model that is stored in place
 * inside its own cycle is held through `Indirect`, the type of
 * `base-files/Indirect.swift` that stores its value outside the struct:
 * `parent: Indirect<Category>?`. An array and a dictionary store their
 * values outside the struct themselves, so `children: [Category]` needs
 * none.
 *
 * Every file of a module reads each type of the module, so the name
 * needs no import.
 */
export class SwiftCodableRef extends SwiftSnippet {
  type = 'ref' as const
  modifiers: Modifiers
  name: string
  annotation: SwiftCodableOptional

  constructor({ context, ref, destinationPath, modifiers, stored }: SwiftCodableRefArgs) {
    super({
      context,
      generatorKey: toModelGeneratorKey({
        generatorId: swiftCodableEntry.id,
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
      projection: SwiftCodableProjection,
      variant: 'main',
    })

    this.name = modelRef.settings.identifier.name

    // A component can say `nullable` itself. A type has no place for
    // that, so each reference to the component says it.
    const target = context.resolveSchemaRefOnce(ref)

    this.modifiers = {
      ...modifiers,
      nullable: modifiers.nullable === true ||
        ('nullable' in target && target.nullable === true),
    }

    this.annotation = new SwiftCodableOptional({
      type: stored && (modelRef.suspended || modelRef.inCycle)
        ? new SwiftCodableIndirect({ type: this.name })
        : this.name,
      modifiers: this.modifiers,
    })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

type SwiftCodableDeclaredRefArgs = {
  context: GenerateContextType
  destinationPath: string
  modifiers: Modifiers
  ref: OasRef<'schema'>
}

/**
 * A `$ref` where it is declared: a component that is another component.
 * It renders the name of the target, which the type alias is a second
 * name of: `typealias Animal = Pet`.
 */
export class SwiftCodableDeclaredRef extends SwiftSnippet {
  type = 'ref' as const
  modifiers: Modifiers
  name: string

  constructor({ context, ref, destinationPath, modifiers }: SwiftCodableDeclaredRefArgs) {
    super({
      context,
      generatorKey: toModelGeneratorKey({
        generatorId: swiftCodableEntry.id,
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
      projection: SwiftCodableProjection,
      variant: 'main',
    }).settings.identifier.name
  }

  override toString(): string {
    return this.name
  }
}

type SwiftCodableIndirectArgs = {
  type: string
}

/** A value that is stored outside the struct that holds it: `Indirect<Category>`. */
class SwiftCodableIndirect {
  type: string

  constructor({ type }: SwiftCodableIndirectArgs) {
    this.type = type
  }

  toString(): string {
    return `${INDIRECT}<${this.type}>`
  }
}

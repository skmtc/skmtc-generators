import { toModelGeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { GenerateContextType } from '@skmtc/core/generate'
import { toModelRef } from '@skmtc/core/ModelDriver'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasRef } from '@skmtc/core/OasRef'
import { SwiftGenericType } from '@skmtc/lang-swift/SwiftGenericType'
import { SwiftSnippet } from '@skmtc/lang-swift/SwiftSnippet'
import { INDIRECT } from './base.ts'
import { SwiftCodableOptional } from './SwiftCodableOptional.ts'
import { SwiftCodableProjection } from './SwiftCodableProjection.ts'
import { swiftCodableEntry } from './mod.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type SwiftCodableRefArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  modifiers: Modifiers
  ref: OasRef<'schema'>
  /** Whether a struct stores the value in place, as the type of a property. */
  stored: boolean
}

/**
 * A `$ref`: the name of the model.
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

  constructor(
    { context, ref, destinationPath, modifiers, stored }: SwiftCodableRefArgs,
  ) {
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
      nullable: modifiers.nullable ||
        ('nullable' in target && target.nullable),
    }

    this.annotation = new SwiftCodableOptional({
      type: stored && (modelRef.suspended || modelRef.inCycle)
        ? new SwiftGenericType({ name: INDIRECT, argument: this.name })
        : this.name,
      modifiers: this.modifiers,
    })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

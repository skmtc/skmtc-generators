import { toModelRef } from '@skmtc/core/ModelDriver'
import type { GenerateContextType } from '@skmtc/core/generate'
import { toModelGeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasRef } from '@skmtc/core/OasRef'
import { RsSnippet } from '@skmtc/lang-rust/RsSnippet'
import { RsBox, RsOption } from '@skmtc/lang-rust/RsType'
import { rsSerdeEntry } from './mod.ts'
import { RsSerdeProjection } from './RsSerdeProjection.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type RsSerdeRefArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  modifiers: Modifiers
  ref: OasRef<'schema'>
  /**
   * Whether the reference is an item of a `Vec` or a value of a `HashMap`,
   * which keep it on the heap.
   */
  onHeap: boolean
}

/**
 * A `$ref` where a type is written: the name of the model, with its `use`.
 *
 * A struct cannot hold itself: its size would have no end. So a reference
 * inside a cycle is a `Box`, unless a `Vec` or a `HashMap` already keeps
 * it on the heap.
 *
 * ```rust
 * pub parent: Option<Box<Category>>,
 * pub children: Vec<Category>,
 * ```
 */
export class RsSerdeRef extends RsSnippet {
  type = 'ref' as const
  modifiers: Modifiers
  name: string
  annotation: RsOption

  constructor({ context, ref, destinationPath, modifiers, onHeap }: RsSerdeRefArgs) {
    super({
      context,
      generatorKey: toModelGeneratorKey({
        generatorId: rsSerdeEntry.id,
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
      projection: RsSerdeProjection,
      variant: 'main',
    })

    this.name = modelRef.settings.identifier.name

    // A component can say `nullable` itself. A type has no place for
    // that, so each reference to the component says it.
    const target = context.resolveSchemaRefOnce(ref)

    this.modifiers = {
      ...modifiers,
      nullable: modifiers.nullable || ('nullable' in target && target.nullable),
    }

    const boxed = !onHeap && (modelRef.suspended || modelRef.inCycle)

    this.annotation = new RsOption({
      type: boxed ? new RsBox(this.name) : this.name,
      modifiers: this.modifiers,
    })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

type RsSerdeDeclaredRefArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  modifiers: Modifiers
  ref: OasRef<'schema'>
}

/**
 * A `$ref` where it is declared: a component that is another component.
 * It renders the name of the target, which the alias is a second name
 * of: `pub type Animal = Pet;`.
 */
export class RsSerdeDeclaredRef extends RsSnippet {
  type = 'ref' as const
  modifiers: Modifiers
  name: string

  constructor(
    { context, ref, destinationPath, modifiers }: RsSerdeDeclaredRefArgs,
  ) {
    super({
      context,
      generatorKey: toModelGeneratorKey({
        generatorId: rsSerdeEntry.id,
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
      projection: RsSerdeProjection,
      variant: 'main',
    }).settings.identifier.name
  }

  override toString(): string {
    return this.name
  }
}

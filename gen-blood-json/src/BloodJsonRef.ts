import type { WorkspacePath } from '@skmtc/core/WorkspacePath'
import type { GenerateContextType } from '@skmtc/core/generate'
import { toModelGeneratorKey } from '@skmtc/core/GeneratorKeys'
import { toModelRef } from '@skmtc/core/ModelDriver'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasRef } from '@skmtc/core/OasRef'
import { BloodSnippet } from '@skmtc/lang-blood/BloodSnippet'
import { bloodJsonEntry } from './mod.ts'
import { BloodJsonOption } from './BloodJsonOption.ts'
import { BloodJsonProjection } from './BloodJsonProjection.ts'

type BloodJsonRefArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  modifiers: Modifiers
  ref: OasRef<'schema'>
}

/**
 * A `$ref`: the name of the model.
 *
 * A reference inside a cycle needs nothing more. Blood puts a type that
 * holds itself on the heap: `pub parent: Option<Category>` in `Category`.
 */
export class BloodJsonRef extends BloodSnippet {
  type = 'ref' as const
  modifiers: Modifiers
  name: string
  annotation: BloodJsonOption

  constructor({ context, ref, destinationPath, modifiers }: BloodJsonRefArgs) {
    super({
      context,
      generatorKey: toModelGeneratorKey({
        generatorId: bloodJsonEntry.id,
        ref,
        variant: 'main',
      }),
      stackTrail: ref.stackTrail.clone(),
    })

    this.name = toModelRef({
      context,
      ref,
      destinationPath,
      projection: BloodJsonProjection,
      variant: 'main',
    }).settings.identifier.name

    // A component can say `nullable` itself. A declaration has no place for
    // that, so each reference to the component says it.
    const target = context.resolveSchemaRefOnce(ref)

    this.modifiers = {
      ...modifiers,
      nullable: modifiers.nullable || ('nullable' in target && target.nullable),
    }

    this.annotation = new BloodJsonOption(this.name, this.modifiers)
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

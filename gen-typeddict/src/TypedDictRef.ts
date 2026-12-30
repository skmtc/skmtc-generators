import { toModelGeneratorKey } from '@skmtc/core/GeneratorKeys'
import { toModelRef } from '@skmtc/core/ModelDriver'
import { PySnippet } from '@skmtc/lang-python'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasRef } from '@skmtc/core/OasRef'
import { applyModifiers } from './modifiers.ts'
import { TypedDictProjection } from './TypedDictProjection.ts'
import { typedDictEntry } from './mod.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type TypedDictRefArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  modifiers: Modifiers
  ref: OasRef<'schema'>
}

export class TypedDictRef extends PySnippet {
  type = 'ref' as const
  modifiers: Modifiers
  name: string

  constructor({ context, ref, destinationPath, modifiers }: TypedDictRefArgs) {
    super({
      context,
      generatorKey: toModelGeneratorKey({
        generatorId: typedDictEntry.id,
        ref,
        variant: 'main',
      }),
      stackTrail: ref.stackTrail.clone(),
    })

    // A cache hit reuses the model, a miss builds it, and the engine
    // writes the import. A reference back to a model that is being built
    // comes out `suspended`; any other reference inside a cycle comes out
    // `inCycle`.
    const modelRef = toModelRef({
      context,
      ref,
      destinationPath,
      projection: TypedDictProjection,
      variant: 'main',
    })

    this.name = modelRef.settings.identifier.name

    // A component can say `nullable` itself. A `TypedDict` has no place
    // for that, so each reference to the component says it.
    const target = context.resolveSchemaRefOnce(ref)

    this.modifiers = {
      ...modifiers,
      nullable: modifiers.nullable ||
        ('nullable' in target && target.nullable),
    }

    // Two modules of a cycle cannot import each other in their headers.
    // Any model of the cycle can be the first one loaded, so each
    // reference inside it imports below the definitions.
    if (modelRef.suspended || modelRef.inCycle) {
      this.register({
        deferredImports: { [modelRef.settings.exportPath]: [this.name] },
        destinationPath,
      })
    }
  }

  override toString(): string {
    return applyModifiers(this.name, this.modifiers)
  }
}

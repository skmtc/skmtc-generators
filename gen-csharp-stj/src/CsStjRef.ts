import type { GenerateContextType } from '@skmtc/core/generate'
import { toModelGeneratorKey } from '@skmtc/core/GeneratorKeys'
import { toModelRef } from '@skmtc/core/ModelDriver'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasRef } from '@skmtc/core/OasRef'
import { CsSnippet } from '@skmtc/lang-csharp/CsSnippet'
import { GENERATOR_ID } from './base.ts'
import { CsStjOptional } from './CsStjOptional.ts'
import { CsStjProjection } from './CsStjProjection.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type CsStjRefArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  modifiers: Modifiers
  ref: OasRef<'schema'>
}

/**
 * A `$ref` to a component that is a model: the name of the model, with
 * `?` where the value can be absent.
 *
 * The files of one folder are one namespace, so the name needs no
 * `using`. A record is a reference type, so a model can hold itself.
 */
export class CsStjRef extends CsSnippet {
  type = 'ref' as const
  modifiers: Modifiers
  name: string
  annotation: CsStjOptional

  constructor(
    { context, ref, destinationPath, modifiers }: CsStjRefArgs,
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

    // A cache hit reuses the model, and a miss builds it.
    this.name = toModelRef({
      context,
      ref,
      destinationPath,
      projection: CsStjProjection,
      variant: 'main',
    }).settings.identifier.name

    // A component can say `nullable` itself. A type has no place for
    // that, so each reference to the component says it.
    const target = context.resolveSchemaRefOnce(ref)

    this.modifiers = {
      ...modifiers,
      nullable: modifiers.nullable || ('nullable' in target && target.nullable),
    }

    this.annotation = new CsStjOptional({
      type: this.name,
      modifiers: this.modifiers,
    })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

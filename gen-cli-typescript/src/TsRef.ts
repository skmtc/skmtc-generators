import { toModelGeneratorKey } from '@skmtc/core/GeneratorKeys'
import { toModelRef } from '@skmtc/core/ModelDriver'
import { TsSnippet } from '@skmtc/lang-typescript'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasRef } from '@skmtc/core/OasRef'
import type { GenerateContextType } from '@skmtc/core/generate'
import { applyModifiers } from './applyModifiers.ts'
import { TsProjection } from './TsProjection.ts'
import denoJson from '../deno.json' with { type: 'json' }
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type TsRefConstructorProps = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  modifiers: Modifiers
  ref: OasRef<'schema'>
}

export class TsRef extends TsSnippet {
  type = 'ref' as const
  name: string
  modifiers: Modifiers
  /** Whether this is a back-reference to a model still being built. A type needs no deferral, so it renders the same. */
  terminal: boolean
  constructor(
    { context, ref, modifiers, destinationPath }: TsRefConstructorProps
  ) {
    super({
      context,
      generatorKey: toModelGeneratorKey({
        generatorId: denoJson.name,
        ref,
        variant: 'main'
      }),
      stackTrail: ref.stackTrail.clone()
    })

    // This clone: a back-reference imports its model too. In a cycle of
    // two or more models, the model that refers back is in another file.
    const modelRef = toModelRef({
      context,
      ref,
      destinationPath,
      projection: TsProjection,
      variant: 'main'
    })

    this.name = modelRef.settings.identifier.name
    this.modifiers = modifiers
    this.terminal = modelRef.suspended
  }

  override toString(): string {
    return applyModifiers(this.name, this.modifiers)
  }
}

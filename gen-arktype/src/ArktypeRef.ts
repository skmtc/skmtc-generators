import type { OasRef } from '@skmtc/core/OasRef'
import { toModelGeneratorKey } from '@skmtc/core/GeneratorKeys'
import { toModelRef } from '@skmtc/core/ModelDriver'
import { TsSnippet } from '@skmtc/lang-typescript'
import { applyValueModifiers } from './applyModifiers.ts'
import type { ArktypeSyntax } from './ArktypeSyntax.ts'
import { ArktypeProjection } from './ArktypeProjection.ts'
import denoJson from '../deno.json' with { type: 'json' }
import type { GenerateContextType } from '@skmtc/core/generate'
import { type Maybe, nothing } from '@skmtc/core/Nothing'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ArktypeRefArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  ref: OasRef<'schema'>
  modifiers: Modifiers
}

export class ArktypeRef extends TsSnippet {
  type = 'ref' as const
  // A name only resolves inside an arktype scope, so a ref can never be spelled
  // in string syntax: `type("user")` reports `'user' is unresolvable`. It is
  // referenced as the `Type` value itself.
  syntax: Maybe<ArktypeSyntax> = nothing
  modifiers: Modifiers
  name: string

  constructor({ context, ref, destinationPath, modifiers }: ArktypeRefArgs) {
    super({
      context,
      generatorKey: toModelGeneratorKey({
        generatorId: denoJson.name,
        ref,
        variant: 'main'
      }),
      stackTrail: ref.stackTrail.clone()
    })

    // A reference back to a model whose projection is being constructed
    // comes back `suspended`; `toModelRef` stitches the import in every case.
    const modelRef = toModelRef({
      context,
      ref,
      destinationPath,
      projection: ArktypeProjection,
      variant: 'main'
    })

    // A lone `type(…)` reads its references when its module loads, and runs
    // a thunk while it parses, so no spelling defers a reference back. A
    // cycle needs its models in one `scope`, which this generator does not
    // render.
    if (modelRef.suspended) {
      throw new Error(
        `${ref.refName} is recursive, which gen-arktype cannot render: each model is a lone type(…), and a reference back to ${ref.refName} fails when the module loads. Remove the cycle from the schema to generate it with gen-arktype.`
      )
    }

    this.name = modelRef.settings.identifier.name
    this.modifiers = modifiers
  }

  override toString(): string {
    return applyValueModifiers(this.name, this.modifiers)
  }
}

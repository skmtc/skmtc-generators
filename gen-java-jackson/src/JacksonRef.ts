import type { GenerateContextType } from '@skmtc/core/generate'
import { toModelGeneratorKey } from '@skmtc/core/GeneratorKeys'
import { toModelRef } from '@skmtc/core/ModelDriver'
import type { OasRef } from '@skmtc/core/OasRef'
import { JavaSnippet } from '@skmtc/lang-java/JavaSnippet'
import denoJson from '../deno.json' with { type: 'json' }
import { JacksonProjection } from './JacksonProjection.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type JacksonRefArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  ref: OasRef<'schema'>
}

/**
 * A `$ref`: the name of the model.
 *
 * A record holds a reference to another object, so a model can refer to
 * itself, and to a model that refers back, with no other form.
 *
 * The files of one folder are one Java package, so the name needs no
 * import.
 */
export class JacksonRef extends JavaSnippet {
  name: string

  constructor({ context, ref, destinationPath }: JacksonRefArgs) {
    super({
      context,
      generatorKey: toModelGeneratorKey({
        generatorId: denoJson.name,
        ref,
        variant: 'main',
      }),
      stackTrail: ref.stackTrail.clone(),
    })

    // A cache hit reuses the model, and a miss builds it. A reference
    // back to a model that is being built gets its name with no build.
    this.name = toModelRef({
      context,
      ref,
      destinationPath,
      projection: JacksonProjection,
      variant: 'main',
    }).settings.identifier.name
  }

  override toString(): string {
    return this.name
  }
}

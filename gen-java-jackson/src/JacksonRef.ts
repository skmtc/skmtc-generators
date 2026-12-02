import { toModelRef } from '@skmtc/core'
import type { GenerateContextType } from '@skmtc/core/generate'
import { toModelGeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasRef } from '@skmtc/core/oas'
import { JavaSnippet } from '@skmtc/lang-java/JavaSnippet'
import { JacksonProjection } from './JacksonProjection.ts'
import { jacksonEntry } from './mod.ts'

type JacksonRefArgs = {
  context: GenerateContextType
  destinationPath: string
  modifiers: Modifiers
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
  type = 'ref' as const
  modifiers: Modifiers
  name: string

  constructor({ context, ref, destinationPath, modifiers }: JacksonRefArgs) {
    super({
      context,
      generatorKey: toModelGeneratorKey({
        generatorId: jacksonEntry.id,
        ref,
        variant: 'main',
      }),
      stackTrail: ref.stackTrail.clone(),
    })

    this.modifiers = modifiers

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

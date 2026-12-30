import type { GenerateContextType } from '@skmtc/core/generate'
import { nothing } from '@skmtc/core/Nothing'
import type { OasObject } from '@skmtc/core/OasObject'
import { JavaSnippet } from '@skmtc/lang-java/JavaSnippet'
import { JavaTypeName } from '@skmtc/lang-java/JavaTypeName'
import { GENERATOR_KEY } from './base.ts'
import { type JacksonType, toJacksonValue } from './Jackson.ts'
import { JacksonUnknown } from './JacksonScalars.ts'
import { MAP } from './lib.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type JacksonMapArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  objectSchema: OasObject
}

/**
 * A map with string keys: `Map<String, T>`, where `T` is the type of
 * `additionalProperties`. An object that says nothing about its values
 * gives `Map<String, Object>`.
 */
export class JacksonMap extends JavaSnippet {
  /** `Map`, with its import. A snippet has a `map` of its own, so the field has another name. */
  mapType: JavaTypeName
  value: JacksonType

  constructor(
    { context, destinationPath, objectSchema }: JacksonMapArgs,
  ) {
    super({ context, generatorKey: GENERATOR_KEY })

    this.mapType = new JavaTypeName({
      context,
      destinationPath,
      qualifiedName: MAP,
    })

    this.value = objectSchema.additionalProperties
      .map((schema) => toJacksonValue({ context, destinationPath, schema, model: nothing }))
      .valueOrElse(() => new JacksonUnknown({ context }))
  }

  override toString(): string {
    return `${this.mapType}<String, ${this.value}>`
  }
}

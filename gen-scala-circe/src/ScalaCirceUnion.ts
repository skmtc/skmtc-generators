import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasDiscriminator, OasRef, OasSchema } from '@skmtc/core/oas'
import { ScalaSnippet } from '@skmtc/lang-scala/ScalaSnippet'
import { ScalaCirceOptional } from './ScalaCirceOptional.ts'

type ScalaCirceUnionArgs = {
  context: GenerateContextType
  destinationPath: string
  members: (OasSchema | OasRef<'schema'>)[]
  schema?: OasSchema | OasRef<'schema'>
  discriminator?: OasDiscriminator
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

/**
 * A `oneOf` or an `anyOf`: `Json`, the JSON of the value as the API sent
 * it.
 *
 * circe has no codec for a Scala union type, and a decoder that tries
 * each member in turn can read a value as the wrong member. The caller
 * reads the value into the member it expects, with `json.as[Cat]`, and
 * writes one with `cat.asJson`.
 *
 * The members are not rendered: the type does not name them.
 */
export class ScalaCirceUnion extends ScalaSnippet {
  type = 'union' as const
  // The two fields of the TypeSystemUnion contract that peers read.
  members: never[] = []
  discriminator: string | undefined
  modifiers: Modifiers
  annotation: ScalaCirceOptional

  constructor(
    { context, generatorKey, destinationPath, discriminator, modifiers, schema }:
      ScalaCirceUnionArgs,
  ) {
    super({ context, generatorKey, stackTrail: schema?.stackTrail.clone() })

    this.discriminator = discriminator?.propertyName
    this.modifiers = modifiers
    this.annotation = new ScalaCirceOptional({ type: 'Json', modifiers })

    this.register({ imports: { 'io.circe': ['Json'] }, destinationPath })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasUnion } from '@skmtc/core/OasUnion'
import { ScalaDoc } from '@skmtc/lang-scala/ScalaDoc'
import { ScalaSnippet } from '@skmtc/lang-scala/ScalaSnippet'
import type { ScalaCircePlace } from './ScalaCircePlace.ts'
import { ScalaCirceUnknown } from './ScalaCirceScalars.ts'
import { ScalaCirceTaggedUnion } from './ScalaCirceTaggedUnion.ts'

type ScalaCirceUnionArgs = {
  context: GenerateContextType
  destinationPath: string
  unionSchema: OasUnion
  modifiers: Modifiers
  generatorKey: GeneratorKey
  place: ScalaCircePlace
}

/**
 * A `oneOf` or an `anyOf` where it is declared: what follows `enum Pet`
 * or `type Shape = `.
 *
 * `toIdentifierType` in `base.ts` gives the kind. An enum is the cases
 * and the codecs of a union that a discriminator decides. A type alias is
 * `Json`, the JSON of the value as the API sent it. circe has no codec for
 * a Scala union type, and a decoder that tries each member in turn can
 * read a value as the wrong member. The caller reads the value into the
 * member it expects, with `json.as[Cat]`, and writes one with
 * `cat.asJson`.
 *
 * The parser makes each union of the document a component, so a union is
 * always declared. The router stops for a union where a type is written.
 */
export class ScalaCirceDeclaredUnion extends ScalaSnippet {
  type = 'union' as const
  // The two fields of the TypeSystemUnion contract that peers read. The
  // type does not name its members.
  members: never[] = []
  discriminator: string | undefined
  modifiers: Modifiers
  // The comment above the declaration: the projection reads it here.
  doc: ScalaDoc
  value: ScalaCirceTaggedUnion | ScalaCirceUnknown

  constructor(
    { context, generatorKey, destinationPath, unionSchema, modifiers, place }: ScalaCirceUnionArgs,
  ) {
    super({ context, generatorKey, stackTrail: unionSchema.stackTrail.clone() })

    this.discriminator = unionSchema.discriminator?.propertyName
    this.modifiers = modifiers
    this.doc = new ScalaDoc({ description: unionSchema.description })

    this.value = place.declares === 'enum'
      ? new ScalaCirceTaggedUnion({ context, destinationPath, typeName: place.name, unionSchema })
      : new ScalaCirceUnknown({
        context,
        destinationPath,
        generatorKey,
        modifiers: { required: true },
      })
  }

  override toString(): string {
    return `${this.value}`
  }
}

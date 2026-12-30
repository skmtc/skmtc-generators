import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { Maybe } from '@skmtc/core/Nothing'
import type { OasUnion } from '@skmtc/core/OasUnion'
import { ScalaSnippet } from '@skmtc/lang-scala/ScalaSnippet'
import type { ScalaCircePlace } from './ScalaCircePlace.ts'
import { ScalaCirceUnknown } from './ScalaCirceScalars.ts'
import { ScalaCirceTaggedUnion } from './ScalaCirceTaggedUnion.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ScalaCirceUnionArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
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
  discriminator: Maybe<string>
  modifiers: Modifiers
  // The comment above the declaration: the projection reads it here.
  description: Maybe<string>
  value: ScalaCirceTaggedUnion | ScalaCirceUnknown

  constructor(
    { context, generatorKey, destinationPath, unionSchema, modifiers, place }: ScalaCirceUnionArgs,
  ) {
    super({ context, generatorKey, stackTrail: unionSchema.stackTrail.clone() })

    this.discriminator = unionSchema.discriminator.map(({ propertyName }) => propertyName)
    this.modifiers = modifiers
    this.description = unionSchema.description

    this.value = place.declares === 'enum'
      ? new ScalaCirceTaggedUnion({ context, destinationPath, typeName: place.name, unionSchema })
      : new ScalaCirceUnknown({
        context,
        destinationPath,
        generatorKey,
        modifiers: { required: true, nullable: false },
      })
  }

  override toString(): string {
    return `${this.value}`
  }
}

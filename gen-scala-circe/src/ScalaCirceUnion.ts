import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasUnion } from '@skmtc/core/OasUnion'
import type { Stringable } from '@skmtc/core/Stringable'
import { createEnum } from '@skmtc/lang-scala/createIdentifier'
import { ScalaDefinition } from '@skmtc/lang-scala/ScalaDefinition'
import { ScalaDoc } from '@skmtc/lang-scala/ScalaDoc'
import { ScalaSnippet } from '@skmtc/lang-scala/ScalaSnippet'
import { ScalaCirceOptional } from './ScalaCirceOptional.ts'
import type { ScalaCircePlace } from './ScalaCircePlace.ts'
import { ScalaCirceUnknown } from './ScalaCirceScalars.ts'
import { ScalaCirceTaggedUnion } from './ScalaCirceTaggedUnion.ts'
import { UnionMembers } from './SchemaFacts.ts'

type ScalaCirceUnionArgs = {
  context: GenerateContextType
  destinationPath: string
  unionSchema: OasUnion
  modifiers: Modifiers
  generatorKey: GeneratorKey
  place: ScalaCircePlace
}

/**
 * A `oneOf` or an `anyOf` where a type is written.
 *
 * A union that a discriminator decides is an enum, which a type position
 * can only name: `ScalaCirceInlineUnion` declares the enum in the scope
 * of the place, and writes its name.
 *
 * Any other union is `Json`, the JSON of the value as the API sent it.
 * circe has no codec for a Scala union type, and a decoder that tries
 * each member in turn can read a value as the wrong member. The caller
 * reads the value into the member it expects, with `json.as[Cat]`, and
 * writes one with `cat.asJson`.
 */
export class ScalaCirceUnion extends ScalaSnippet {
  type = 'union' as const
  // The two fields of the TypeSystemUnion contract that peers read. The
  // type does not name its members.
  members: never[] = []
  discriminator: string | undefined
  modifiers: Modifiers
  annotation: ScalaCirceOptional

  constructor(
    { context, generatorKey, destinationPath, unionSchema, modifiers, place }: ScalaCirceUnionArgs,
  ) {
    super({ context, generatorKey, stackTrail: unionSchema.stackTrail.clone() })

    this.discriminator = unionSchema.discriminator?.propertyName
    this.modifiers = modifiers

    this.annotation = new ScalaCirceOptional({
      type: new UnionMembers(unionSchema).isTagged
        ? new ScalaCirceInlineUnion({ context, destinationPath, unionSchema, place })
        : new ScalaCirceUnknown({
          context,
          destinationPath,
          generatorKey,
          modifiers: { required: true },
        }),
      modifiers,
    })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

/**
 * A `oneOf` or an `anyOf` where it is declared: what follows `enum Pet`
 * or `type Shape = `.
 *
 * `toIdentifierType` in `base.ts` gives the kind. An enum is the cases
 * and the codecs of a union that a discriminator decides. A type alias is
 * `Json`.
 */
export class ScalaCirceDeclaredUnion extends ScalaSnippet {
  type = 'union' as const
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

type ScalaCirceInlineUnionArgs = {
  context: GenerateContextType
  destinationPath: string
  unionSchema: OasUnion
  place: ScalaCircePlace
}

/**
 * An inline union that a discriminator decides: an enum that the scope of
 * its place declares, and the name that code writes for it. For a
 * property of a class, that is the companion of the class: `Visit.Pet`.
 */
class ScalaCirceInlineUnion extends ScalaSnippet {
  reference: Stringable

  constructor({ context, destinationPath, unionSchema, place }: ScalaCirceInlineUnionArgs) {
    super({ context })

    const typeName = place.scope.names.claim(place.name)

    this.reference = place.scope.toReference(typeName)

    place.scope.add(
      new ScalaDefinition({
        context,
        identifier: createEnum(typeName),
        value: new ScalaCirceTaggedUnion({ context, destinationPath, typeName, unionSchema }),
      }),
    )
  }

  override toString(): string {
    return `${this.reference}`
  }
}

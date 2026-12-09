import { KtAnnotation, KtSnippet } from '@skmtc/lang-kotlin'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { OasDiscriminator } from '@skmtc/core/OasDiscriminator'
import { OasObject } from '@skmtc/core/OasObject'
import type { OasRef } from '@skmtc/core/OasRef'
import { OasString } from '@skmtc/core/OasString'
import type { OasUnion } from '@skmtc/core/OasUnion'
import type { StackTrail } from '@skmtc/core/StackTrail'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { toKotlinValue } from './Kotlin.ts'
import { JACKSON_ANNOTATION_PACKAGE } from './lib.ts'
import { toMemberTag } from './sealedMembership.ts'

type KotlinMemberTagArgs = {
  member: OasRef<'schema'>
  discriminator: OasDiscriminator
}

/**
 * The value of the discriminator that says a JSON object is one member.
 * It is the key of `mapping` that points at the member. With no such key,
 * it is the one value that the member allows for the property
 * (`kind: { enum: ['cat'] }`). With neither, it is the name of the
 * member's schema, as OpenAPI has it.
 *
 * The parser makes an inline member a component with a name from its
 * place (`Pet_oneOf_0`), which no JSON has as a value. So the value of
 * the member comes before that name.
 */
class KotlinMemberTag {
  tag: string

  constructor({ member, discriminator }: KotlinMemberTagArgs) {
    const { propertyName, mapping = {} } = discriminator

    const target = member.resolve()

    const property = target instanceof OasObject
      ? target.properties?.[propertyName]?.resolve()
      : undefined

    const values = property instanceof OasString
      ? property.enums
        .map((values: (string | null)[]) => values.filter((value) => value !== null))
        .valueOr([])
      : []

    this.tag = toMemberTag(member, mapping, values.length === 1 ? values[0] : member.refName)
  }
}

type KotlinSealedInterfaceArgs = {
  context: GenerateContextType
  destinationPath: string
  unionSchema: OasUnion
  generatorKey: GeneratorKey
}

type KotlinSubTypeArgs = {
  context: GenerateContextType
  generatorKey: GeneratorKey
  stackTrail: StackTrail
  member: TypeSystemValue
  tag: string
}

/**
 * One `@JsonSubTypes` entry. Holds the walked member ref SNIPPET — never
 * its rendered string — so the member's name stays in the value chain
 * and its model construction/import stitching ride along. A `KtSnippet`
 * (not a plain Stringable) so the entry's span carries the member ref's
 * stackTrail like every other node in the tree.
 */
class KotlinSubType extends KtSnippet {
  member: TypeSystemValue
  tag: string

  constructor({ context, generatorKey, stackTrail, member, tag }: KotlinSubTypeArgs) {
    super({ context, generatorKey, stackTrail })

    this.member = member
    this.tag = tag
  }

  override toString(): string {
    return `JsonSubTypes.Type(value = ${this.member}::class, name = "${this.tag}")`
  }
}

/**
 * The (empty) body of a generated `sealed interface` plus its class-level
 * annotations — `KtDefinition`'s bodyless idiom renders the bare
 * declaration when this value renders nothing after the head.
 *
 * Carries the polymorphic wiring via the `KtAnnotated` protocol:
 * `@JsonTypeInfo(use = NAME, include = PROPERTY, property = "<tag>")`
 * plus `@JsonSubTypes(Type(value = Dog::class, name = "dog"), …)`.
 * With `As.PROPERTY` Jackson consumes the discriminator during
 * deserialization and writes it during serialization, which is why the
 * member data classes OMIT the property (see `sealedMembership.ts`).
 *
 * Members are walked through the router so every `$ref` gets its model
 * built (or cache-hit) and its import registered — same-package imports
 * are then dropped centrally by `KtFile`.
 *
 * The retired gen-kotlin-kotlinx `KtSealedInterfaceValue` is the direct
 * ancestor; this is its Jackson flavor on the current lang-kotlin API.
 */
export class KotlinSealedInterface extends KtSnippet {
  annotations: KtAnnotation[]
  subTypes: KotlinSubType[]

  constructor(
    { context, generatorKey, destinationPath, unionSchema }:
      KotlinSealedInterfaceArgs,
  ) {
    super({ context, generatorKey, stackTrail: unionSchema.stackTrail.clone() })

    const { discriminator, members } = unionSchema

    if (!discriminator) {
      throw new Error(
        'a sealed interface value requires a discriminated union — only the shape dispatch routes here',
      )
    }

    this.subTypes = members.map((member) => {
      if (!member.isRef()) {
        throw new Error(
          'a sealed union member must be a $ref — the qualifying predicate guarantees it',
        )
      }

      const value = toKotlinValue({
        schema: member,
        required: true,
        destinationPath,
        context,
      })

      return new KotlinSubType({
        context,
        generatorKey,
        stackTrail: member.stackTrail.clone(),
        member: value,
        tag: new KotlinMemberTag({ member, discriminator }).tag,
      })
    })

    this.annotations = [
      new KtAnnotation({
        context,
        destinationPath,
        name: 'JsonTypeInfo',
        packageName: JACKSON_ANNOTATION_PACKAGE,
        args: [
          'use = JsonTypeInfo.Id.NAME',
          'include = JsonTypeInfo.As.PROPERTY',
          `property = "${discriminator.propertyName}"`,
        ],
      }),
      new KtAnnotation({
        context,
        destinationPath,
        name: 'JsonSubTypes',
        packageName: JACKSON_ANNOTATION_PACKAGE,
        args: this.subTypes,
      }),
    ]
  }

  override toString(): string {
    // The bodyless idiom: annotations render above the head via the
    // KtAnnotated protocol; nothing renders after `sealed interface Name`.
    return ''
  }
}

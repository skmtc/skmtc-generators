import { List } from '@skmtc/core/List'
import { toModelRef } from '@skmtc/core/ModelDriver'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { Maybe } from '@skmtc/core/Nothing'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasUnion } from '@skmtc/core/OasUnion'
import type { Stringable } from '@skmtc/core/Stringable'
import { ScalaIndented } from '@skmtc/lang-scala/ScalaIndented'
import { ScalaNameScope } from '@skmtc/lang-scala/ScalaNameScope'
import { ScalaObject } from '@skmtc/lang-scala/ScalaObject'
import { ScalaQualified } from '@skmtc/lang-scala/ScalaQualified'
import { ScalaSnippet } from '@skmtc/lang-scala/ScalaSnippet'
import { toStringLiteral } from '@skmtc/lang-scala/toStringLiteral'
import { CURSOR, toPackageQualifier, UNION_RESERVED_NAMES, UNION_VALUE } from './base.ts'
import { ScalaCirceProjection } from './ScalaCirceProjection.ts'
import { DiscriminatorValues, UnionMembers } from './SchemaFacts.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ScalaCirceTaggedUnionArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  typeName: string
  unionSchema: OasUnion
}

/**
 * A union that a discriminator decides, as it is declared: an enum with a
 * case for each member, and a companion with its codecs.
 *
 * ```scala
 * enum Pet:
 *   case Cat(value: orders.Cat)
 *   case Dog(value: orders.Dog)
 *
 * object Pet:
 *   given Encoder[Pet] = …
 *
 *   given Decoder[Pet] = …
 * ```
 *
 * A case holds its member, so the member keeps its own codecs, can be a
 * member of two unions, and needs no search of the document for the
 * unions that it is in. The decoder reads the discriminator and then the
 * member that has that value, so it never reads a value as the wrong
 * member.
 *
 * The enum is closed: a value of the discriminator that no member has
 * fails to decode.
 */
export class ScalaCirceTaggedUnion extends ScalaSnippet {
  // The comment above the declaration: Scala's definition reads it here.
  description: Maybe<string>
  cases: ScalaIndented
  companion: ScalaObject

  constructor({ context, destinationPath, typeName, unionSchema }: ScalaCirceTaggedUnionArgs) {
    super({ context })

    // A case named as its enum, or as a name that the companion reads,
    // would hide it there.
    const names = new ScalaNameScope([typeName, ...UNION_RESERVED_NAMES])
    const propertyName = unionSchema.discriminator
      .map(({ propertyName }) => propertyName)
      .valueOr('')

    const members = new UnionMembers(unionSchema).refs.map((ref) =>
      new UnionMember({ context, destinationPath, ref, names, propertyName })
    )

    this.description = unionSchema.description
    this.cases = new ScalaIndented(new List(members, '\n'))

    this.companion = new ScalaObject({
      name: typeName,
      members: [
        new UnionEncoder({ typeName, members }),
        new UnionDecoder({ typeName, propertyName, members }),
      ],
    })

    this.register({
      imports: { 'io.circe': ['Decoder', 'DecodingFailure', 'Encoder'], 'io.circe.syntax': ['*'] },
      destinationPath,
    })
  }

  override toString(): string {
    return `:
${this.cases}

${this.companion}`
  }
}

type UnionMemberArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  ref: OasRef<'schema'>
  /** The names of the cases of the enum. */
  names: ScalaNameScope
  /** The property that the discriminator names. */
  propertyName: string
}

/**
 * One member of a union, as a case of its enum: `case Cat(value: orders.Cat)`.
 *
 * The case has the name of the model. Inside the enum that name is the
 * case, so the type of the value has the package of the model before it.
 */
class UnionMember extends ScalaSnippet {
  caseName: string
  type: ScalaQualified
  /** The values of the discriminator that say the value is this member. */
  tags: string[]

  constructor({ context, destinationPath, ref, names, propertyName }: UnionMemberArgs) {
    super({ context })

    const { identifier, exportPath } = toModelRef({
      context,
      ref,
      destinationPath,
      projection: ScalaCirceProjection,
      variant: 'main',
    }).settings

    this.caseName = names.claim(identifier.name)

    this.type = new ScalaQualified({
      qualifier: toPackageQualifier(exportPath, context.settings),
      name: identifier.name,
    })

    this.tags = new DiscriminatorValues(ref, propertyName).values
  }

  override toString(): string {
    return `case ${this.caseName}(${UNION_VALUE}: ${this.type})`
  }
}

type UnionEncoderArgs = {
  typeName: string
  members: UnionMember[]
}

/**
 * The encoder of a union: the JSON of the member that the case holds. The
 * member writes the discriminator itself, as one of its properties.
 *
 * ```scala
 * given Encoder[Pet] = Encoder.instance:
 *   case Cat(value) => value.asJson
 *   case Dog(value) => value.asJson
 * ```
 */
class UnionEncoder {
  typeName: string
  cases: ScalaIndented

  constructor({ typeName, members }: UnionEncoderArgs) {
    this.typeName = typeName

    this.cases = new ScalaIndented(
      new List(members.map((member) => new EncoderCase(member.caseName)), '\n'),
    )
  }

  toString(): string {
    return `given Encoder[${this.typeName}] = Encoder.instance:
${this.cases}`
  }
}

/** The JSON of one case of a union: `case Cat(value) => value.asJson`. */
class EncoderCase {
  caseName: string

  constructor(caseName: string) {
    this.caseName = caseName
  }

  toString(): string {
    return `case ${this.caseName}(${UNION_VALUE}) => ${UNION_VALUE}.asJson`
  }
}

type UnionDecoderArgs = {
  typeName: string
  propertyName: string
  members: UnionMember[]
}

/**
 * The decoder of a union: it reads the discriminator, and then the member
 * that has that value. Any other value fails, and the failure names it.
 *
 * ```scala
 * given Decoder[Pet] = Decoder.instance: cursor =>
 *   cursor.get[String]("kind").flatMap:
 *     case "cat" => cursor.as[orders.Cat].map(Cat(_))
 *     case "dog" => cursor.as[orders.Dog].map(Dog(_))
 *     case other => Left(DecodingFailure(s"Unknown Pet: $other", cursor.history))
 * ```
 */
class UnionDecoder {
  typeName: string
  propertyName: string
  cases: ScalaIndented

  constructor({ typeName, propertyName, members }: UnionDecoderArgs) {
    this.typeName = typeName
    this.propertyName = propertyName

    this.cases = new ScalaIndented(
      new List(
        members.flatMap(({ tags, type, caseName }) =>
          tags.map((tag) => new DecoderCase({ tag, type, caseName }))
        ), '\n',
      ),
      { levels: 2 },
    )
  }

  toString(): string {
    return `given Decoder[${this.typeName}] = Decoder.instance: ${CURSOR} =>
  ${CURSOR}.get[String](${toStringLiteral(this.propertyName)}).flatMap:
${this.cases}
    case other => Left(DecodingFailure(s"Unknown ${this.typeName}: $other", ${CURSOR}.history))`
  }
}

type DecoderCaseArgs = {
  /** A value of the discriminator. */
  tag: string
  type: Stringable
  caseName: string
}

/** The read of one member of a union: `case "cat" => cursor.as[orders.Cat].map(Cat(_))`. */
class DecoderCase {
  tag: string
  type: Stringable
  caseName: string

  constructor({ tag, type, caseName }: DecoderCaseArgs) {
    this.tag = tag
    this.type = type
    this.caseName = caseName
  }

  toString(): string {
    return `case ${toStringLiteral(this.tag)} => ${CURSOR}.as[${this.type}].map(${this.caseName}(_))`
  }
}

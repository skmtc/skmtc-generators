import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasString } from '@skmtc/core/OasString'
import type { Stringable } from '@skmtc/core/Stringable'
import { createEnum } from '@skmtc/lang-scala/createIdentifier'
import { ScalaDefinition } from '@skmtc/lang-scala/ScalaDefinition'
import { ScalaDoc } from '@skmtc/lang-scala/ScalaDoc'
import { ScalaEnum, ScalaEnumCase } from '@skmtc/lang-scala/ScalaEnum'
import { ScalaNameScope } from '@skmtc/lang-scala/ScalaNameScope'
import { ScalaObject } from '@skmtc/lang-scala/ScalaObject'
import { ScalaParameter } from '@skmtc/lang-scala/ScalaParameter'
import { ScalaSnippet } from '@skmtc/lang-scala/ScalaSnippet'
import { scalaTypes } from '@skmtc/lang-scala/scalaTypes'
import { toStringLiteral } from '@skmtc/lang-scala/toStringLiteral'
import { ENUM_RESERVED_NAMES, ENUM_VALUE, FORMAT_TYPES, toCaseName } from './base.ts'
import { ScalaCirceOptional } from './ScalaCirceOptional.ts'
import type { ScalaCircePlace } from './ScalaCircePlace.ts'
import { EnumValues } from './SchemaFacts.ts'

type ScalaCirceStringArgs = {
  context: GenerateContextType
  stringSchema: OasString
  modifiers: Modifiers
  destinationPath: string
  generatorKey: GeneratorKey
  place: ScalaCircePlace
}

/**
 * A string where a type is written: `String`, the type of its format
 * (`OffsetDateTime`, `LocalDate`, `UUID`), the name of the enum of its
 * values (`Order.Status`), or an `Option` of one of them where it can be
 * absent.
 */
export class ScalaCirceString extends ScalaSnippet {
  type = 'string' as const
  stringSchema: OasString
  // format + enums are part of the TypeSystemString contract peers rely on.
  format: string | undefined
  enums: string[] | (string | null)[] | undefined
  modifiers: Modifiers
  annotation: ScalaCirceOptional

  constructor(
    { context, stringSchema, generatorKey, destinationPath, modifiers, place }:
      ScalaCirceStringArgs,
  ) {
    super({
      context,
      generatorKey,
      stackTrail: stringSchema.stackTrail.clone(),
    })

    this.stringSchema = stringSchema
    this.format = stringSchema.format
    this.enums = stringSchema.enums
    this.modifiers = modifiers

    const { values, hasValues } = new EnumValues(stringSchema)

    this.annotation = new ScalaCirceOptional({
      type: hasValues
        ? new ScalaCirceInlineEnum({ context, destinationPath, stringSchema, values, place })
        : new ScalaCirceFormat({ context, destinationPath, format: stringSchema.format }),
      modifiers,
    })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

/**
 * A string where it is declared: what follows `enum OrderStatus` or
 * `type Timestamp = `.
 *
 * `toIdentifierType` in `base.ts` gives the kind. An enum is its cases
 * and its codecs. A type alias is `String`, or the type of the format.
 */
export class ScalaCirceDeclaredString extends ScalaSnippet {
  type = 'string' as const
  stringSchema: OasString
  format: string | undefined
  enums: string[] | (string | null)[] | undefined
  modifiers: Modifiers
  // The comment above the declaration: the projection reads it here.
  doc: ScalaDoc
  value: ScalaCirceEnum | ScalaCirceFormat

  constructor(
    { context, stringSchema, generatorKey, destinationPath, modifiers, place }:
      ScalaCirceStringArgs,
  ) {
    super({
      context,
      generatorKey,
      stackTrail: stringSchema.stackTrail.clone(),
    })

    this.stringSchema = stringSchema
    this.format = stringSchema.format
    this.enums = stringSchema.enums
    this.modifiers = modifiers
    this.doc = new ScalaDoc({ description: stringSchema.description })

    this.value = place.declares === 'enum'
      ? new ScalaCirceEnum({
        context,
        destinationPath,
        typeName: place.name,
        stringSchema,
        values: new EnumValues(stringSchema).values,
      })
      : new ScalaCirceFormat({ context, destinationPath, format: stringSchema.format })
  }

  override toString(): string {
    return `${this.value}`
  }
}

type ScalaCirceFormatArgs = {
  context: GenerateContextType
  destinationPath: string
  format: string | undefined
}

/**
 * The Scala type of a string: the type of its format, with its import
 * (`OffsetDateTime`), or `String` for a format that has none.
 */
class ScalaCirceFormat extends ScalaSnippet {
  name: string

  constructor({ context, destinationPath, format }: ScalaCirceFormatArgs) {
    super({ context })

    const formatType = FORMAT_TYPES.get(format ?? '')

    this.name = formatType?.name ?? scalaTypes.string

    this.register({
      imports: formatType === undefined ? {} : { [formatType.module]: [formatType.name] },
      destinationPath,
    })
  }

  override toString(): string {
    return this.name
  }
}

type ScalaCirceInlineEnumArgs = {
  context: GenerateContextType
  destinationPath: string
  stringSchema: OasString
  values: string[]
  place: ScalaCircePlace
}

/**
 * An inline string with values: an enum that the scope of its place
 * declares, and the name that code writes for it. For a property of a
 * class, that is the companion of the class: `Order.Status`.
 */
class ScalaCirceInlineEnum extends ScalaSnippet {
  reference: Stringable

  constructor(
    { context, destinationPath, stringSchema, values, place }: ScalaCirceInlineEnumArgs,
  ) {
    super({ context })

    const typeName = place.scope.names.claim(place.name)

    this.reference = place.scope.toReference(typeName)

    place.scope.add(
      new ScalaDefinition({
        context,
        identifier: createEnum(typeName),
        value: new ScalaCirceEnum({ context, destinationPath, typeName, stringSchema, values }),
      }),
    )
  }

  override toString(): string {
    return `${this.reference}`
  }
}

type ScalaCirceEnumArgs = {
  context: GenerateContextType
  destinationPath: string
  typeName: string
  stringSchema: OasString
  values: string[]
}

/**
 * An enum, as it is declared: a case for each value, and a companion
 * with its codecs.
 *
 * ```scala
 * enum OrderStatus(val value: String):
 *   case Pending extends OrderStatus("pending")
 *   case Shipped extends OrderStatus("shipped")
 *
 * object OrderStatus:
 *   given Encoder[OrderStatus] = …
 *
 *   given Decoder[OrderStatus] = …
 * ```
 *
 * The enum is closed: a value that the API adds later fails to decode.
 */
class ScalaCirceEnum extends ScalaSnippet {
  // The comment above the declaration: Scala's definition reads it here.
  doc: ScalaDoc
  cases: ScalaEnum
  companion: ScalaObject

  constructor({ context, destinationPath, typeName, stringSchema, values }: ScalaCirceEnumArgs) {
    super({ context })

    // Two values can give one name: `+1` and `-1`. A case named as its
    // enum, or as a name that the companion reads, would hide it there.
    const names = new ScalaNameScope([typeName, ...ENUM_RESERVED_NAMES])

    this.doc = new ScalaDoc({ description: stringSchema.description })

    this.cases = new ScalaEnum({
      parameters: [
        new ScalaParameter({ name: ENUM_VALUE, type: scalaTypes.string, member: true }),
      ],
      cases: values.map((value) =>
        new ScalaEnumCase({
          name: names.claim(toCaseName(value)),
          parent: typeName,
          arguments: [toStringLiteral(value)],
        })
      ),
    })

    this.companion = new ScalaObject({
      name: typeName,
      members: [new ScalaCirceEnumEncoder(typeName), new ScalaCirceEnumDecoder(typeName)],
    })

    this.register({ imports: { 'io.circe': ['Decoder', 'Encoder'] }, destinationPath })
  }

  override toString(): string {
    return `${this.cases}

${this.companion}`
  }
}

/** The encoder of an enum: the value of the case, as a JSON string. */
class ScalaCirceEnumEncoder {
  typeName: string

  constructor(typeName: string) {
    this.typeName = typeName
  }

  toString(): string {
    return `given Encoder[${this.typeName}] = Encoder.encodeString.contramap(_.${ENUM_VALUE})`
  }
}

/** The decoder of an enum: the case that has the value, or a failure that names the value. */
class ScalaCirceEnumDecoder {
  typeName: string

  constructor(typeName: string) {
    this.typeName = typeName
  }

  toString(): string {
    return `given Decoder[${this.typeName}] = Decoder.decodeString.emap: text =>
  ${this.typeName}.values.find(_.${ENUM_VALUE} == text).toRight(s"Unknown ${this.typeName}: $text")`
  }
}

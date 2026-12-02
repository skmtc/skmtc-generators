import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasString } from '@skmtc/core/oas'
import { ScalaEnum, ScalaEnumCase } from '@skmtc/lang-scala/ScalaEnum'
import { ScalaNameScope } from '@skmtc/lang-scala/ScalaNameScope'
import { ScalaObject } from '@skmtc/lang-scala/ScalaObject'
import { ScalaSnippet } from '@skmtc/lang-scala/ScalaSnippet'
import { toStringLiteral } from '@skmtc/lang-scala/toStringLiteral'
import { FORMAT_TYPES, toCaseName } from './base.ts'
import type { Declaration } from './ScalaCirce.ts'
import { ScalaCirceOptional } from './ScalaCirceOptional.ts'

type ScalaCirceStringArgs = {
  context: GenerateContextType
  stringSchema: OasString
  modifiers: Modifiers
  destinationPath: string
  generatorKey: GeneratorKey
}

/**
 * A string where a type is written: `String`, the type of its format
 * (`OffsetDateTime`, `LocalDate`, `UUID`), or an `Option` of either where
 * it can be absent.
 *
 * An inline enum is a `String`: its values have no type of their own. A
 * component that is an enum has one: see {@link ScalaCirceDeclaredString}.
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
    { context, stringSchema, generatorKey, destinationPath, modifiers }: ScalaCirceStringArgs,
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

    this.annotation = new ScalaCirceOptional({
      type: new ScalaCirceFormat({ context, destinationPath, format: stringSchema.format }),
      modifiers,
    })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

type ScalaCirceDeclaredStringArgs = ScalaCirceStringArgs & {
  declaration: Declaration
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
  value: ScalaCirceEnum | ScalaCirceFormat

  constructor(
    {
      context,
      stringSchema,
      generatorKey,
      destinationPath,
      modifiers,
      declaration,
    }: ScalaCirceDeclaredStringArgs,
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

    this.value = declaration.kind === 'enum'
      ? new ScalaCirceEnum({
        context,
        destinationPath,
        typeName: declaration.name,
        // `null` is a member of an OpenAPI 3.1 enum. It is not a string.
        values: (stringSchema.enums ?? []).filter((value) => value !== null),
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

    this.name = formatType?.name ?? 'String'

    this.register({
      imports: formatType === undefined ? {} : { [formatType.module]: [formatType.name] },
      destinationPath,
    })
  }

  override toString(): string {
    return this.name
  }
}

type ScalaCirceEnumArgs = {
  context: GenerateContextType
  destinationPath: string
  typeName: string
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
  cases: ScalaEnum
  companion: ScalaObject

  constructor({ context, destinationPath, typeName, values }: ScalaCirceEnumArgs) {
    super({ context })

    // Two values can give one name: `+1` and `-1`.
    const names = new ScalaNameScope()

    this.cases = new ScalaEnum({
      parameters: ['val value: String'],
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
    return `given Encoder[${this.typeName}] = Encoder.encodeString.contramap(_.value)`
  }
}

/** The decoder of an enum: the case that has the value, or a failure that names the value. */
class ScalaCirceEnumDecoder {
  typeName: string

  constructor(typeName: string) {
    this.typeName = typeName
  }

  toString(): string {
    return `given Decoder[${this.typeName}] = Decoder.decodeString.emap: value =>
  ${this.typeName}.values.find(_.value == value).toRight(s"Unknown ${this.typeName}: $value")`
  }
}

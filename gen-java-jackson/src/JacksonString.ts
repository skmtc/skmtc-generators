import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasString } from '@skmtc/core/OasString'
import type { JavaBlockItem } from '@skmtc/lang-java/JavaBlock'
import { JavaNestedType } from '@skmtc/lang-java/JavaNestedType'
import { JavaSnippet } from '@skmtc/lang-java/JavaSnippet'
import { JavaTypeName } from '@skmtc/lang-java/JavaTypeName'
import { EnumValues, FORMAT_TYPES, GENERATOR_KEY, STRING } from './base.ts'
import { JacksonEnum } from './JacksonEnum.ts'
import { JacksonValueRecord } from './JacksonValueRecord.ts'

type JacksonStringArgs = {
  context: GenerateContextType
  destinationPath: string
  stringSchema: OasString
  inlineName: string
}

/**
 * A string where a type is written.
 *
 * With an enum it is an enum, which a type position can only name: the
 * enum is a nested type of the file, named `inlineName`. Any other string
 * is `String`, or the type of its format.
 */
export class JacksonString extends JavaSnippet {
  type: JavaNestedType | JacksonFormat

  constructor(
    { context, destinationPath, stringSchema, inlineName }: JacksonStringArgs,
  ) {
    super({
      context,
      generatorKey: GENERATOR_KEY,
      stackTrail: stringSchema.stackTrail.clone(),
    })

    const { values } = new EnumValues(stringSchema)

    this.type = values.length > 0
      ? new JavaNestedType({
        context,
        destinationPath,
        declaration: new JacksonEnum({
          context,
          destinationPath,
          name: inlineName,
          values,
          description: stringSchema.description,
        }),
      })
      : new JacksonFormat({ context, destinationPath, stringSchema })
  }

  override toString(): string {
    return `${this.type}`
  }
}

type JacksonDeclaredStringArgs = {
  context: GenerateContextType
  destinationPath: string
  stringSchema: OasString
  /** The name of the type that the model declares. */
  name: string
  nestedTypes: JavaBlockItem
}

/**
 * A string where it is declared: a model's own type.
 *
 * With an enum it is an enum with a constant for each value. Any other
 * string is a record with the one component `value`, of the type that
 * the type position writes.
 */
export class JacksonDeclaredString extends JavaSnippet {
  declaration: JacksonEnum | JacksonValueRecord

  constructor(
    { context, destinationPath, stringSchema, name, nestedTypes }:
      JacksonDeclaredStringArgs,
  ) {
    super({
      context,
      generatorKey: GENERATOR_KEY,
      stackTrail: stringSchema.stackTrail.clone(),
    })

    const { values } = new EnumValues(stringSchema)
    const { description } = stringSchema

    this.declaration = values.length > 0
      ? new JacksonEnum({ context, destinationPath, name, values, description })
      : new JacksonValueRecord({
        context,
        destinationPath,
        name,
        nestedTypes,
        description,
        type: new JacksonFormat({ context, destinationPath, stringSchema }),
      })
  }

  override toString(): string {
    return `${this.declaration}`
  }
}

type JacksonFormatArgs = {
  context: GenerateContextType
  destinationPath: string
  stringSchema: OasString
}

/**
 * A string with no enum: `String`, or the type of its format
 * (`OffsetDateTime`, `LocalDate`, `UUID`, `URI`) with its import.
 */
class JacksonFormat extends JavaTypeName {
  constructor({ context, destinationPath, stringSchema }: JacksonFormatArgs) {
    super({
      context,
      destinationPath,
      qualifiedName: FORMAT_TYPES.get(stringSchema.format ?? '') ?? STRING,
    })
  }
}

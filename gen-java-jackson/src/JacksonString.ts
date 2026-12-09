import type { GenerateContextType } from '@skmtc/core/generate'
import { type Maybe, nothing } from '@skmtc/core/Nothing'
import type { OasString } from '@skmtc/core/OasString'
import { JavaNestedType } from '@skmtc/lang-java/JavaNestedType'
import { JavaTypeName } from '@skmtc/lang-java/JavaTypeName'
import { FORMAT_TYPES, GENERATOR_KEY, STRING, toNestedName } from './base.ts'
import type { JacksonModel } from './Jackson.ts'
import { JacksonDeclarable } from './JacksonDeclarable.ts'
import { JacksonEnum } from './JacksonEnum.ts'
import { JacksonValueRecord } from './JacksonValueRecord.ts'

type JacksonStringArgs = {
  context: GenerateContextType
  destinationPath: string
  stringSchema: OasString
  inlineName: string
  model: JacksonModel | undefined
}

/**
 * A string.
 *
 * Where a type is written, a string with an enum is an enum, which a
 * type position can only name: the enum is a nested type of the file.
 * Any other string is `String`, or the type of its format.
 *
 * Where the string is the model of a file, it is the declaration: an
 * enum with a constant for each value, or a record with the one
 * component `value`.
 */
export class JacksonString extends JacksonDeclarable {
  type: StringEnum | StringFormat

  constructor(args: JacksonStringArgs) {
    super({
      context: args.context,
      generatorKey: GENERATOR_KEY,
      stackTrail: args.stringSchema.stackTrail.clone(),
    })

    const { values } = new EnumValues(args.stringSchema)

    this.type = values.length > 0
      ? new StringEnum({ ...args, values })
      : new StringFormat(args)
  }

  override toString(): string {
    return `${this.type}`
  }
}

/**
 * The values of a string enum that are strings. `null` is a member of an
 * OpenAPI 3.1 enum, and is not a string. A string schema with one value
 * or more is an enum.
 */
class EnumValues {
  values: string[]

  constructor(schema: OasString) {
    this.values = schema.enums
      .map((values: (string | null)[]) => values.filter((value) => value !== null))
      .valueOr([])
  }
}

/** A string with an enum: the enum of a model, or the name of a nested enum. */
class StringEnum {
  enum: JacksonEnum | NestedEnum

  constructor(
    { context, destinationPath, stringSchema, inlineName, model, values }:
      & JacksonStringArgs
      & { values: string[] },
  ) {
    const { description } = stringSchema

    this.enum = model === undefined
      ? new NestedEnum({
        context,
        destinationPath,
        inlineName,
        values,
        description,
      })
      : new JacksonEnum({
        context,
        destinationPath,
        name: model.name,
        values,
        description,
      })
  }

  toString(): string {
    return `${this.enum}`
  }
}

type NestedEnumArgs = {
  context: GenerateContextType
  destinationPath: string
  inlineName: string
  values: string[]
  description: Maybe<string>
}

/** An inline string with an enum: a nested enum of the file, and its name. */
class NestedEnum extends JavaNestedType {
  constructor(
    { context, destinationPath, inlineName, values, description }:
      NestedEnumArgs,
  ) {
    super({
      context,
      destinationPath,
      declaration: new JacksonEnum({
        context,
        destinationPath,
        name: toNestedName(context, destinationPath, inlineName),
        values,
        description,
      }),
    })
  }
}

/** A string with no enum: its Java type, or the record of a model of that type. */
class StringFormat {
  format: JacksonValueRecord | JacksonFormat

  constructor(
    { context, destinationPath, stringSchema, model }: JacksonStringArgs,
  ) {
    const format = new JacksonFormat({ context, destinationPath, stringSchema })

    this.format = model === undefined ? format : new JacksonValueRecord({
      context,
      destinationPath,
      name: model.name,
      nestedTypes: model.nestedTypes,
      description: stringSchema.description,
      type: format,
    })
  }

  toString(): string {
    return `${this.format}`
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
      qualifiedName: stringSchema.format
        .map((format) => FORMAT_TYPES.get(format) ?? nothing)
        .valueOr(STRING),
    })
  }
}

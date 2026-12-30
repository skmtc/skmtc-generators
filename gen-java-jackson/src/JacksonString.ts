import type { GenerateContextType } from '@skmtc/core/generate'
import { type Maybe, nothing } from '@skmtc/core/Nothing'
import type { OasString } from '@skmtc/core/OasString'
import { JavaTypeName } from '@skmtc/lang-java/JavaTypeName'
import { FORMAT_TYPES, GENERATOR_KEY, STRING } from './base.ts'
import type { JacksonModel } from './Jackson.ts'
import { JacksonDeclarable } from './JacksonDeclarable.ts'
import { JacksonEnum } from './JacksonEnum.ts'
import { JacksonValueRecord } from './JacksonValueRecord.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type JacksonStringArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  stringSchema: OasString
  model: Maybe<JacksonModel>
}

/**
 * A string.
 *
 * Where a type is written, a string is `String`, or the type of its
 * format. The parser makes a string with an enum of two values or more
 * a component, so such a position has a `$ref`. An enum of one value
 * stays, and is its scalar.
 *
 * Where the string is the model of a file, it is the declaration: an
 * enum with a constant for each value, or a record with the one
 * component `value`.
 */
export class JacksonString extends JacksonDeclarable {
  type: JacksonEnum | StringFormat

  constructor(args: JacksonStringArgs) {
    super({
      context: args.context,
      generatorKey: GENERATOR_KEY,
      stackTrail: args.stringSchema.stackTrail.clone(),
    })

    const { model, stringSchema } = args
    const { values } = new EnumValues(stringSchema)

    this.type = model
      .map(({ name }) =>
        values.length === 0 ? nothing : new JacksonEnum({
          context: args.context,
          destinationPath: args.destinationPath,
          name,
          values,
          description: stringSchema.description,
        })
      )
      .valueOrElse(() => new StringFormat(args))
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

/** A string with no enum: its Java type, or the record of a model of that type. */
class StringFormat {
  format: JacksonValueRecord | JacksonFormat

  constructor(
    { context, destinationPath, stringSchema, model }: JacksonStringArgs,
  ) {
    const format = new JacksonFormat({ context, destinationPath, stringSchema })

    this.format = model
      .map(({ name }) =>
        new JacksonValueRecord({
          context,
          destinationPath,
          name,
          description: stringSchema.description,
          type: format,
        })
      )
      .valueOr(format)
  }

  toString(): string {
    return `${this.format}`
  }
}

type JacksonFormatArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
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

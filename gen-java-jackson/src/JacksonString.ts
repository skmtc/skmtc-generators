import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasString } from '@skmtc/core/oas'
import type { JavaAnnotations } from '@skmtc/lang-java/JavaAnnotation'
import type { JavaDoc } from '@skmtc/lang-java/JavaDoc'
import { JavaSnippet } from '@skmtc/lang-java/JavaSnippet'
import { JavaTypeName } from '@skmtc/lang-java/JavaTypeName'
import { EnumValues, FORMAT_TYPES } from './base.ts'
import { JacksonEnum } from './JacksonEnum.ts'
import { JacksonValueRecord } from './JacksonValueRecord.ts'

type JacksonStringArgs = {
  context: GenerateContextType
  stringSchema: OasString
  modifiers: Modifiers
  destinationPath: string
  generatorKey: GeneratorKey
}

/**
 * A string where a type is written: `String`, or the type of its format
 * (`OffsetDateTime`, `LocalDate`, `UUID`), with its import.
 *
 * An inline enum is a `String`: its values have no type of their own to
 * be constants of. A component that is an enum has one: see
 * {@link JacksonDeclaredString}.
 */
export class JacksonString extends JavaSnippet {
  type = 'string' as const
  stringSchema: OasString
  // format + enums are part of the TypeSystemString contract peers rely on.
  format: string | undefined
  enums: string[] | (string | null)[] | undefined
  modifiers: Modifiers
  javaType: JavaTypeName | 'String'

  constructor(
    { context, stringSchema, generatorKey, destinationPath, modifiers }: JacksonStringArgs,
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

    const qualifiedName = FORMAT_TYPES.get(stringSchema.format ?? '')

    this.javaType = qualifiedName === undefined
      ? 'String'
      : new JavaTypeName({ context, destinationPath, qualifiedName })
  }

  override toString(): string {
    return `${this.javaType}`
  }
}

type JacksonDeclaredStringArgs = {
  context: GenerateContextType
  stringSchema: OasString
  destinationPath: string
  generatorKey: GeneratorKey
  /** The name of the type that the declaration declares. */
  typeName: string
}

/**
 * A string where it is declared: the value of a model's own definition.
 *
 * With an enum it is an enum with a constant for each value. Any other
 * string is a record with the one component `value`, of the type that
 * the type position writes. `toIdentifierType` in `base.ts` gives the
 * definition its kind from the same {@link EnumValues}.
 */
export class JacksonDeclaredString extends JavaSnippet {
  declaration: JacksonEnum | JacksonValueRecord
  javadoc: JavaDoc
  annotations: JavaAnnotations

  constructor(
    { context, stringSchema, generatorKey, destinationPath, typeName }: JacksonDeclaredStringArgs,
  ) {
    super({
      context,
      generatorKey,
      stackTrail: stringSchema.stackTrail.clone(),
    })

    const { values } = new EnumValues(stringSchema)
    const { description } = stringSchema

    this.declaration = values.length > 0
      ? new JacksonEnum({ context, destinationPath, generatorKey, typeName, values, description })
      : new JacksonValueRecord({
        context,
        destinationPath,
        generatorKey,
        typeName,
        description,
        type: new JacksonString({
          context,
          stringSchema,
          modifiers: { required: true },
          destinationPath,
          generatorKey,
        }),
      })

    this.javadoc = this.declaration.javadoc
    this.annotations = this.declaration.annotations
  }

  override toString(): string {
    return `${this.declaration}`
  }
}

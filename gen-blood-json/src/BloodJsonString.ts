import type { WorkspacePath } from '@skmtc/core/WorkspacePath'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { Maybe } from '@skmtc/core/Nothing'
import type { OasString } from '@skmtc/core/OasString'
import type { SchemaToValueFn } from '@skmtc/core/TypeSystem'
import { BloodSnippet } from '@skmtc/lang-blood/BloodSnippet'
import { createEnum } from '@skmtc/lang-blood/createIdentifier'
import { BloodJsonBase, toInlineEnumName } from './base.ts'
import { toBloodJsonDeclaration } from './BloodJson.ts'
import { BloodJsonEnum } from './BloodJsonEnum.ts'
import { BloodJsonOption } from './BloodJsonOption.ts'
import { StringEnum } from './StringEnum.ts'

type BloodJsonStringArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  schema: OasString
  modifiers: Modifiers
  generatorKey: GeneratorKey
}

/**
 * A string where a type is written: `str`, for each format.
 *
 * The parser makes an `enum` of two values or more a component, so such a
 * place has a `$ref`. An `enum` of one value stays here:
 * `BloodJsonInlineEnum` declares its enum in the file, and gives the name.
 */
export class BloodJsonString extends BloodSnippet {
  type = 'string' as const
  // format and enums are a part of the TypeSystemString contract.
  format: Maybe<string>
  enums: Maybe<string[] | (string | null)[]>
  modifiers: Modifiers
  /** Whether the type is `str`, and not the name of an enum. */
  isText: boolean
  annotation: BloodJsonOption

  constructor({ context, generatorKey, destinationPath, modifiers, schema }: BloodJsonStringArgs) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.format = schema.format
    this.enums = schema.enums
    this.modifiers = modifiers

    this.isText = !new StringEnum(schema).isDeclared

    this.annotation = new BloodJsonOption(
      this.isText
        ? 'str'
        : new BloodJsonInlineEnum({ context, destinationPath, schema }),
      modifiers,
    )
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

type BloodJsonInlineEnumArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  schema: OasString
}

/**
 * The enum of an inline string, as `insert` declares it in the file that
 * has the string. The routers are read when it is called: they import this
 * file.
 */
class BloodJsonInlineEnumModel extends BloodJsonBase {
  static schemaToValueFn: SchemaToValueFn = (args) => toBloodJsonDeclaration(args)

  static createIdentifier = createEnum
}

/**
 * A string with one value, where a type is written: the name of an enum
 * that the file declares.
 *
 * ```blood
 * pub struct Topper {
 *     pub kind: TopperPropertiesKind,
 * }
 *
 * pub enum TopperPropertiesKind {
 *     @std.Json(rename: "topper")
 *     Topper,
 * }
 * ```
 *
 * The enum refuses each other value, so a union with no `discriminator`
 * reads the member that has the value.
 */
class BloodJsonInlineEnum extends BloodSnippet {
  name: string

  constructor({ context, destinationPath, schema }: BloodJsonInlineEnumArgs) {
    super({ context })

    const pointer = schema.stackTrail.toSchemaPointer()
    const asked = toInlineEnumName(pointer)

    // `insert` declares the enum once, and a second walk of the string gets
    // that one. Two places can ask for one name (`kind` and `Kind`), and
    // the second then gets the enum of the first. So it takes the next name
    // that is free or that is its own.
    const toName = (counter: number): string => {
      const inserted = context.insert({
        projection: BloodJsonInlineEnumModel,
        schema,
        name: counter === 1 ? asked : `${asked}${counter}`,
        destinationPath,
      })

      const value = inserted.toValue()

      return value instanceof BloodJsonEnum && value.stackTrail.toSchemaPointer() === pointer
        ? inserted.toName()
        : toName(counter + 1)
    }

    this.name = toName(1)
  }

  override toString(): string {
    return this.name
  }
}

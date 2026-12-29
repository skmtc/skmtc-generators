import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { Maybe } from '@skmtc/core/Nothing'
import type { OasString } from '@skmtc/core/OasString'
import { blood } from '@skmtc/lang-blood/BloodLang'
import { BloodSnippet } from '@skmtc/lang-blood/BloodSnippet'
import { createEnum } from '@skmtc/lang-blood/createIdentifier'
import { toInlineEnumName } from './base.ts'
import { BloodJsonEnum } from './BloodJsonEnum.ts'
import { BloodJsonOption } from './BloodJsonOption.ts'
import { StringEnum } from './StringEnum.ts'

type BloodJsonStringArgs = {
  context: GenerateContextType
  destinationPath: string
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
        : new BloodJsonInlineEnum({ context, destinationPath, schema, generatorKey }),
      modifiers,
    )
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

type BloodJsonInlineEnumArgs = {
  context: GenerateContextType
  destinationPath: string
  schema: OasString
  generatorKey: GeneratorKey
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

  constructor({ context, destinationPath, schema, generatorKey }: BloodJsonInlineEnumArgs) {
    super({ context })

    const pointer = schema.stackTrail.toSchemaPointer()
    const asked = toInlineEnumName(pointer)

    // A second walk of the string gets the declaration of the first. Two
    // places can ask for one name (`kind` and `Kind`), so the second place
    // takes the next name that is free or that is its own.
    const toName = (counter: number): string => {
      const name = context.claimInlineName({
        name: counter === 1 ? asked : `${asked}${counter}`,
        destinationPath,
        lang: blood,
      })

      const found = context.findDefinition({ name, exportPath: destinationPath })

      if (found === undefined) {
        this.defineAndRegister({
          identifier: createEnum(name),
          value: new BloodJsonEnum({
            context,
            schema,
            modifiers: { required: true },
            generatorKey,
          }),
          destinationPath,
        })

        return name
      }

      return found.value instanceof BloodJsonEnum &&
          found.value.stackTrail.toSchemaPointer() === pointer
        ? name
        : toName(counter + 1)
    }

    this.name = toName(1)
  }

  override toString(): string {
    return this.name
  }
}

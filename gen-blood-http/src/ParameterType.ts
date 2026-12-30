import type { WorkspacePath } from '@skmtc/core/WorkspacePath'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasParameter } from '@skmtc/core/OasParameter'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { OasString } from '@skmtc/core/OasString'
import type { Stringable } from '@skmtc/core/Stringable'
import { StringEnum, toBloodJsonDeclaration } from '@skmtc/gen-blood-json'
import { BloodOption, BloodVec } from '@skmtc/lang-blood/BloodGeneric'
import { BloodSnippet } from '@skmtc/lang-blood/BloodSnippet'
import { EnumParameter } from './EnumParameter.ts'

type ParameterTypeArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  parameter: OasParameter
  required: boolean
}

/**
 * The type of a parameter: `str`, `Option<i64>`, `Vec<Flavor>`.
 *
 * A URL and a header hold text. Blood writes an integer, a boolean and an
 * enum as text, and an array as a query parameter that repeats. The type of
 * every other parameter is `str`, and the caller writes the text: a date, a
 * decimal number, a list with commas, an object.
 */
export class ParameterType extends BloodSnippet {
  type: Stringable

  constructor({ context, destinationPath, parameter, required }: ParameterTypeArgs) {
    super({ context })

    const { schema, location, style, explode } = parameter

    // An array in the query is `tags=a&tags=b` by default.
    const repeats = location === 'query' && style.valueOr('form') === 'form' && explode

    const type = schema
      .map((present) =>
        toParameterValue({ context, destinationPath, schema: present, repeats })
      )
      .valueOr('str')

    // An empty list sends nothing, so a list has no `Option`.
    this.type = required || type instanceof BloodVec ? type : new BloodOption(type)
  }

  override toString(): string {
    return `${this.type}`
  }
}

type ToParameterValueArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  schema: OasSchema | OasRef<'schema'>
  /** Whether a list is a parameter for each of its items. */
  repeats: boolean
}

/** The router for a value that is text in the request. */
const toParameterValue = (
  { context, destinationPath, schema: schemaNode, repeats }: ToParameterValueArgs,
): Stringable => {
  const schema = schemaNode.resolve()

  switch (schema.type) {
    case 'array':
      return repeats
        ? new BloodVec(
          toParameterValue({ context, destinationPath, schema: schema.items, repeats: false }),
        )
        : 'str'
    case 'integer':
    case 'boolean':
      return toBloodJsonDeclaration({ context, destinationPath, schema, required: true })
    case 'string':
      return new StringParameter({ context, destinationPath, schema: schemaNode, target: schema })
    default:
      return 'str'
  }
}

type StringParameterArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  schema: OasSchema | OasRef<'schema'>
  /** The string that `schema` is, or refers to. */
  target: OasString
}

/** A string: the name of its enum where a component declares one, and else `str`. */
class StringParameter extends BloodSnippet {
  type: Stringable

  constructor({ context, destinationPath, schema, target }: StringParameterArgs) {
    super({ context })

    this.type = schema.isRef() && new StringEnum(target).isDeclared
      ? new EnumParameter({ context, destinationPath, ref: schema })
      : 'str'
  }

  override toString(): string {
    return `${this.type}`
  }
}

import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasOperation, OasParameter } from '@skmtc/core/oas'
import { type RubyDataValue, toRubyDataValue } from '@skmtc/gen-ruby-data'
import { RubyNameScope } from '@skmtc/lang-ruby/RubyNameScope'
import { RubySnippet } from '@skmtc/lang-ruby/RubySnippet'
import { RESERVED_NAMES, toParameterName } from './base.ts'

type OperationParametersArgs = {
  context: GenerateContextType
  /** The file of the method that has the parameters. */
  destinationPath: string
  operation: OasOperation
}

/**
 * What the document says about the parameters of an operation, with one
 * Ruby name for each. The comment of a method, its parameters and its
 * request read the same parameters from it.
 *
 * Each parameter is a local variable of the method, so two parameters
 * that give one Ruby name (`user-id` and `user_id`, or `id` in the path
 * and `id` in the query) cannot both keep it: the second gets a number.
 */
export class OperationParameters {
  path: Parameter[]
  query: Parameter[]
  header: Parameter[]

  constructor(
    { context, destinationPath, operation }: OperationParametersArgs,
  ) {
    const names = new RubyNameScope(RESERVED_NAMES)

    this.path = operation.toParams(['path']).map((parameter) =>
      new Parameter({
        context,
        destinationPath,
        parameter,
        name: names.claim(toParameterName(parameter.name)),
      })
    )

    this.query = operation.toParams(['query']).map((parameter) =>
      new Parameter({
        context,
        destinationPath,
        parameter,
        name: names.claim(toParameterName(parameter.name)),
      })
    )

    this.header = operation.toParams(['header']).map((parameter) =>
      new Parameter({
        context,
        destinationPath,
        parameter,
        name: names.claim(toParameterName(parameter.name)),
      })
    )
  }
}

type ParameterArgs = {
  context: GenerateContextType
  destinationPath: string
  parameter: OasParameter
  /** The final Ruby name. */
  name: string
}

/**
 * One parameter of an operation. It renders its YARD type, which
 * gen-ruby-data writes for the schema: `Integer, nil`.
 *
 * `value.encode` is the expression that the request sends: the parameter
 * itself, or its text for a value that is not its own JSON form
 * (`since&.iso8601`).
 */
export class Parameter extends RubySnippet {
  /** The name of the variable in the method: `pet_id`. */
  name: string
  /** The name as the request sends it: `petId`. */
  key: string
  description: string | undefined
  /** `nil`, for a parameter that the caller can leave out. */
  defaultValue: 'nil' | undefined
  value: RubyDataValue

  constructor({ context, destinationPath, parameter, name }: ParameterArgs) {
    super({ context })

    const required = parameter.required === true

    this.name = name
    this.key = parameter.name
    this.description = parameter.description
    this.defaultValue = required ? undefined : 'nil'

    this.value = toRubyDataValue({
      context,
      destinationPath,
      schema: parameter.toSchema(),
      required,
      subject: { json: name, ruby: name },
    })
  }

  override toString(): string {
    return `${this.value}`
  }
}

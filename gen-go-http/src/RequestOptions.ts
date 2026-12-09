import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasParameter } from '@skmtc/core/OasParameter'
import { toGoJsonType } from '@skmtc/gen-go-json'
import {
  createType,
  GoField,
  GoOmitTag,
  GoParameter,
  GoSnippet,
  GoStruct,
  GoTag,
} from '@skmtc/lang-go'
import type { NamedParameter, OperationParameters } from './OperationParameters.ts'

type RequestOptionsArgs = {
  context: GenerateContextType
  destinationPath: string
  /** The name of the struct: `GetAPIPetsOptions`. */
  name: string
  /** The method that takes the struct, as a reader writes it: `PetsService.GetAPIPets`. */
  methodName: string
  parameters: OperationParameters
}

/**
 * The options of a method: a struct with a field for each query parameter
 * and each header, declared beside the method. It renders the parameter
 * that takes it.
 *
 * ```go
 * // GetAPIPetsOptions has the query parameters and the headers of PetsService.GetAPIPets.
 * type GetAPIPetsOptions struct {
 * 	Limit *int64 `url:"limit"`
 * 	XRequestID *string `url:"-"`
 * }
 * ```
 *
 * The method takes a pointer, and `nil` sends no parameter.
 */
export class RequestOptions extends GoSnippet {
  parameter: GoParameter

  constructor(
    { context, destinationPath, name, methodName, parameters }: RequestOptionsArgs,
  ) {
    super({ context })

    this.parameter = new GoParameter({ name: 'opts', type: `*${name}` })

    this.defineAndRegister({
      identifier: createType(name),
      value: new OptionsStruct({
        context,
        description:
          `${name} has the query parameters and the headers of ${methodName}.`,
        fields: [
          ...parameters.query.map((named) =>
            new OptionField({ context, destinationPath, named, inQuery: true })
          ),
          // A header is not in the query: the method sets it on the request.
          ...parameters.header.map((named) =>
            new OptionField({ context, destinationPath, named, inQuery: false })
          ),
        ],
      }),
      destinationPath,
    })
  }

  override toString(): string {
    return `${this.parameter}`
  }
}

type OptionsStructArgs = {
  context: GenerateContextType
  description: string
  fields: OptionField[]
}

/** What follows the name of an options struct, and the comment above it. */
class OptionsStruct extends GoSnippet {
  // The comment above the declaration: Go's definition reads it here.
  description: string
  value: GoStruct

  constructor({ context, description, fields }: OptionsStructArgs) {
    super({ context })

    this.description = description
    this.value = new GoStruct(fields)
  }

  override toString(): string {
    return `${this.value}`
  }
}

type OptionFieldArgs = {
  context: GenerateContextType
  destinationPath: string
  named: NamedParameter
  /** Whether the package that writes the query reads the field. */
  inQuery: boolean
}

/**
 * One field of an options struct. Its type is the one that gen-go-json
 * writes for the schema of the parameter, so a parameter that can be
 * absent is a pointer or a slice, and the hand-written `addOptions`
 * leaves out one that is `nil`.
 */
class OptionField extends GoSnippet {
  field: GoField

  constructor({ context, destinationPath, named, inQuery }: OptionFieldArgs) {
    super({ context })

    const parameter: OasParameter = named.parameter
    this.field = new GoField({
      name: named.name,
      type: toGoJsonType({
        schema: parameter.toSchema(),
        required: parameter.required === true,
        destinationPath,
        context,
      }),
      // `GoField` takes a string, or `undefined` for none.
      description: parameter.description.valueOr(undefined),
      // A header is not in the query: the method sets it on the request.
      tags: [
        inQuery
          ? new GoTag({ key: 'url', name: parameter.name })
          : new GoOmitTag({ key: 'url' }),
      ],
    })
  }

  override toString(): string {
    return `${this.field}`
  }
}

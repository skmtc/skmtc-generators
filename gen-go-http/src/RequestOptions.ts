import type { GenerateContextType } from '@skmtc/core/generate'
import { type Maybe, Present } from '@skmtc/core/Nothing'
import type { OasParameter } from '@skmtc/core/OasParameter'
import type { ParamsProjectionConstructorArgs } from '@skmtc/core/toParamsProjectionBase'
import { toGoJsonType } from '@skmtc/gen-go-json'
import { GoField, GoOmitTag, GoSnippet, GoStruct, GoTag } from '@skmtc/lang-go'
import { RequestOptionsBase, type RequestOptionsParams, toServiceName } from './base.ts'
import type { NamedParameter } from './OperationParameters.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

/**
 * The options of a method: a struct with a field for each query parameter
 * and each header, declared beside the method.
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
export class RequestOptions extends RequestOptionsBase {
  // The comment above the declaration: Go's definition reads it here.
  description: Maybe<string>
  value: GoStruct

  constructor(args: ParamsProjectionConstructorArgs<RequestOptionsParams>) {
    super(args)

    const { context, params } = args
    const { service, methodName, parameters } = params
    const { identifier, exportPath: destinationPath } = this.settings

    this.description = new Present(
      `${identifier.name} has the query parameters and the headers of ${
        toServiceName(service.name)
      }.${methodName}.`,
    )

    this.value = new GoStruct([
      ...parameters.query.map((named) =>
        new OptionField({ context, destinationPath, named, inQuery: true })
      ),
      // A header is not in the query: the method sets it on the request.
      ...parameters.header.map((named) =>
        new OptionField({ context, destinationPath, named, inQuery: false })
      ),
    ])
  }

  override toString(): string {
    return `${this.value}`
  }
}

type OptionFieldArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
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
        required: parameter.required,
        destinationPath,
        context,
      }),
      description: parameter.description,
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

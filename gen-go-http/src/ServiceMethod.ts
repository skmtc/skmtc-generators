import type {
  GenerateContextType,
  OasOperation,
  OasOperationProjectionConstructorArgs,
  OasRef,
  OasSchema,
  TypeSystemValue,
} from '@skmtc/core'
import { toGoJsonType } from '@skmtc/gen-go-json'
import {
  GoFunctionValue,
  GoList,
  GoParameter,
  GoSnippet,
  toGoOasOperationProjectionBase,
} from '@skmtc/lang-go'
import denoJson from '../deno.json' with { type: 'json' }
import { toMethodName, toOptionsName, toServiceName } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { OperationParameters } from './OperationParameters.ts'
import { RequestOptions } from './RequestOptions.ts'
import {
  ErrorCheck,
  NewRequest,
  PathExpression,
  RequestHeaders,
  RequestURL,
} from './RequestSteps.ts'
import { ResponseDecode, ResponseDiscard } from './ResponseSteps.ts'
import { Service } from './Service.ts'

const ServiceMethodBase = toGoOasOperationProjectionBase<EnrichmentSchema>({
  id: denoJson.name,
  toIdentifierName: ({ operation, variant }) => toMethodName(operation, variant),
  // The receiver of the method is its service.
  toIdentifierType: (operation) => ({
    type: 'method',
    typeName: `*${toServiceName(operation)}`,
  }),
  toIndex: () => Service,
})

/**
 * The method of an operation: a member of its service.
 *
 * ```go
 * // Find a pet by its id.
 * //
 * // GET /pets/{petId}
 * func (s *PetsService) GetAPIPetsPetID(ctx context.Context, petID int64) (*Pet, *Response, error) {
 * 	u := fmt.Sprintf("pets/%v", url.PathEscape(fmt.Sprint(petID)))
 *
 * 	req, err := s.client.NewRequest(ctx, "GET", u, nil)
 * 	…
 * }
 * ```
 *
 * The parameters are the context, each path parameter, the body, and the
 * options: a struct with the query parameters and the headers. The
 * results are the value of the response when it has a body, the response
 * and the error.
 */
export class ServiceMethod extends ServiceMethodBase {
  // The comment above the declaration: Go's definition reads it here.
  description: string
  value: GoFunctionValue

  constructor(args: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super(args)

    const { context, operation } = args
    const destinationPath = this.settings.exportPath
    const methodName = this.settings.identifier.name

    const parameters = new OperationParameters(operation)

    const body = operation.toRequestBody(({ schema, requestBody }) =>
      new TypedParameter({
        context,
        destinationPath,
        name: 'body',
        schema,
        required: requestBody.required === true,
      })
    )

    const options = parameters.query.length + parameters.header.length === 0
      ? undefined
      : new RequestOptions({
        context,
        destinationPath,
        name: toOptionsName(methodName),
        methodName: `${toServiceName(operation)}.${methodName}`,
        parameters,
      })

    const responseSchema = operation.toSuccessResponse()?.resolve().toSchema()

    const response = responseSchema === undefined
      ? undefined
      : new ResponseType({ context, destinationPath, schema: responseSchema })

    // The values that a failed step returns before the error.
    const failure = new ErrorCheck(response === undefined ? ['nil'] : ['nil', 'nil'])

    this.description = `${
      GoList.toParagraphs([
        operation.summary ?? operation.description,
        new Route(operation),
      ])
    }`

    this.value = new GoFunctionValue({
      parameters: [
        new GoParameter({ name: 'ctx', type: 'context.Context' }),
        ...parameters.path.map(({ parameter, name }) =>
          new TypedParameter({
            context,
            destinationPath,
            name,
            schema: parameter.toSchema(),
            required: true,
          })
        ),
        body,
        options,
      ],
      results: [response, '*Response', 'error'],
      statements: [
        new RequestURL({
          path: new PathExpression({
            context,
            destinationPath,
            operation,
            parameters: parameters.path,
          }),
          hasOptions: options !== undefined,
          failure,
        }),
        new NewRequest({ operation, hasBody: body !== undefined, failure }),
        parameters.header.length === 0 ? undefined : new RequestHeaders(parameters.header),
        response === undefined ? new ResponseDiscard() : new ResponseDecode(response),
      ],
    })

    this.register({ imports: ['context'] })
  }

  override toString(): string {
    return `${this.value}`
  }
}

/** The method and the path of an operation, as the document writes them: `GET /pets/{petId}`. */
class Route {
  method: string
  path: string

  constructor(operation: OasOperation) {
    this.method = operation.method.toUpperCase()
    this.path = operation.path
  }

  toString(): string {
    return `${this.method} ${this.path}`
  }
}

type TypedParameterArgs = {
  context: GenerateContextType
  destinationPath: string
  /** The final Go name. */
  name: string
  schema: OasSchema | OasRef<'schema'>
  required: boolean
}

/**
 * One parameter of a method: `petID int64`, `body NewPet`.
 *
 * Its type is the one that gen-go-json writes for the schema, so a `$ref`
 * is the name of its model, and a body that can be absent is a pointer.
 */
class TypedParameter extends GoSnippet {
  parameter: GoParameter

  constructor({ context, destinationPath, name, schema, required }: TypedParameterArgs) {
    super({ context })

    this.parameter = new GoParameter({
      name,
      type: toGoJsonType({ schema, required, destinationPath, context }),
    })
  }

  override toString(): string {
    return `${this.parameter}`
  }
}

type ResponseTypeArgs = {
  context: GenerateContextType
  destinationPath: string
  schema: OasSchema | OasRef<'schema'>
}

/**
 * The type of the value of a response: `*Pet`, `[]Pet`.
 *
 * It is the type of a value that can be absent, so each result can be
 * `nil`: a method returns `nil` for it beside an error.
 */
class ResponseType extends GoSnippet {
  type: TypeSystemValue

  constructor({ context, destinationPath, schema }: ResponseTypeArgs) {
    super({ context })

    this.type = toGoJsonType({ schema, required: false, destinationPath, context })
  }

  override toString(): string {
    return `${this.type}`
  }
}

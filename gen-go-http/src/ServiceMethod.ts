import { type Maybe, nothing, Present } from '@skmtc/core/Nothing'
import type { Stringable } from '@skmtc/core/Stringable'
import { List } from '@skmtc/core/List'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/oasOperationTypes'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { toGoJsonType } from '@skmtc/gen-go-json'
import {
  GoFunctionValue,
  type GoIdentifierType,
  GoParameter,
  GoSnippet,
  toGoOasOperationProjectionBase,
} from '@skmtc/lang-go'
import denoJson from '../deno.json' with { type: 'json' }
import {
  type RequestOptionsParams,
  toMethodName,
  toServiceParams,
} from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { OperationParameters } from './OperationParameters.ts'
import { RequestOptions } from './RequestOptions.ts'
import {
  ErrorCheck,
  NewRequest,
  RequestBody,
  RequestHeaders,
  RequestPath,
  RequestQuery,
} from './RequestSteps.ts'
import { ResponseDecode, ResponseDiscard } from './ResponseSteps.ts'
import { Service } from './Service.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

const ServiceMethodBase = toGoOasOperationProjectionBase<EnrichmentSchema>({
  id: denoJson.name,
  toIdentifierName: ({ operation, variant }) => toMethodName(operation, variant),
  // The receiver of the method is its service, by its name in the run: a
  // service has a counter when a model has its name (`WebService2`).
  toIdentifierType: (operation, context): GoIdentifierType => {
    const { identifier } = context.toParamsContentSettings({
      projection: Service,
      params: toServiceParams(operation),
    })

    return { type: 'method', typeName: `*${identifier.name}` }
  },
})

/**
 * The method of an operation: a member of its service. It has no file of
 * its own: the entry inserts it into the service of its tag.
 *
 * ```go
 * // Find a pet by its id.
 * //
 * // GET /pets/{petId}
 * func (s *PetsService) GetAPIPetsPetID(ctx context.Context, petID int64) (*Pet, *Response, error) {
 * 	u, err := expandPath("pets/%v", petID)
 * 	…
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
  description: Maybe<List>
  value: GoFunctionValue

  constructor(args: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super(args)

    const { context, operation } = args
    const destinationPath = this.settings.exportPath
    const methodName = this.settings.identifier.name

    const parameters = new OperationParameters(operation)

    const bodyParameter = operation.toRequestBody(({ schema, requestBody }) =>
      new TypedParameter({
        context,
        destinationPath,
        name: 'body',
        schema: schema.origin === 'root' ? schema.resolve() : schema,
        required: requestBody.required,
      })
    )

    const body = operation.toRequestBody(({ requestBody, contentType }) =>
      new RequestBody({ required: requestBody.required, contentType })
    )

    const options: Maybe<OptionsParameter> = parameters.query.length + parameters.header.length === 0
      ? nothing
      : new Present(
        new OptionsParameter({
          context,
          params: { service: toServiceParams(operation), methodName, parameters },
        }),
      )

    const response = operation
      .toSuccessSchema()
      .map((ref) => new ResponseType({ context, destinationPath, schema: ref.origin === 'root' ? ref.resolve() : ref }))

    // The values that a failed step returns before the error.
    const failure = new ErrorCheck(response.map(() => ['nil', 'nil']).valueOr(['nil']))

    const path = new RequestPath({ operation, parameters: parameters.path, failure })

    this.description = new Present(
      new List<Stringable>([
        // `List` leaves out a `Nothing`.
        operation.summary.or(operation.description),
        new Route(operation),
      ], '\n\n'),
    )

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
        bodyParameter,
        options,
      ],
      results: [response, '*Response', 'error'],
      statements: [
        path,
        options.map(() => new RequestQuery({ hasError: path.declaresError, failure })),
        new NewRequest({ operation, body, failure }),
        parameters.header.length === 0 ? nothing : new RequestHeaders(parameters.header),
        response.map((type) => new ResponseDecode(type)).valueOr(new ResponseDiscard()),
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

type OptionsParameterArgs = {
  context: GenerateContextType
  params: RequestOptionsParams
}

/** The options as a parameter of the method: `opts *GetAPIPetsOptions`. It inserts the struct. */
class OptionsParameter extends GoSnippet {
  parameter: GoParameter

  constructor({ context, params }: OptionsParameterArgs) {
    super({ context })

    const struct = context.insert({ projection: RequestOptions, params })

    this.parameter = new GoParameter({ name: 'opts', type: `*${struct.toName()}` })
  }

  override toString(): string {
    return `${this.parameter}`
  }
}

type TypedParameterArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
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
  destinationPath: WorkspacePath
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

import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/dsl'
import type { OasOperation } from '@skmtc/core/oas'
import { toRsSerdeType } from '@skmtc/gen-rust-serde'
import { RsChain } from '@skmtc/lang-rust/RsChain'
import { RsFunctionValue } from '@skmtc/lang-rust/RsFunction'
import { RsGeneric } from '@skmtc/lang-rust/RsGeneric'
import { RsList } from '@skmtc/lang-rust/RsList'
import { toRsOasOperationProjectionBase } from '@skmtc/lang-rust/toRsOasOperationProjectionBase'
import denoJson from '../deno.json' with { type: 'json' }
import {
  BODY_PARAMETER,
  CLIENT_PATH,
  ERROR_NAME,
  HEADERS_PARAMETER,
  QUERY_PARAMETER,
  toHeadersName,
  toMethodName,
  toMethodPath,
  toQueryName,
} from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { ParametersStruct, TypedParameter } from './MethodParameters.ts'
import { OperationParameters } from './OperationParameters.ts'
import {
  BodyStep,
  ParametersStep,
  PathStep,
  RequestStart,
  ResponseDecode,
  ResponseDiscard,
} from './RequestSteps.ts'
import { Service } from './Service.ts'

const ServiceMethodBase = toRsOasOperationProjectionBase<EnrichmentSchema>({
  id: denoJson.name,
  toIdentifierName: ({ operation, variant }) =>
    toMethodName(operation, variant),
  // The caller awaits each method.
  toIdentifierType: () => ({ type: 'asyncFn' }),
  toIndex: () => Service,
})

/**
 * The method of an operation: a member of its service.
 *
 * ```rust
 * /// Find a pet by its id.
 * ///
 * /// `GET /pets/{petId}`
 * pub async fn get_api_pets_pet_id(&self, pet_id: i64) -> Result<Pet, ApiError> {
 *     self.client
 *         .request("GET", "/pets/{petId}")
 *         .path("petId", &pet_id)
 *         .fetch()
 *         .await
 * }
 * ```
 *
 * The parameters are each path parameter, the body, the struct of the
 * query parameters and the struct of the headers. The result is the value
 * of the response, or `()` when it has no body.
 */
export class ServiceMethod extends ServiceMethodBase {
  // The comment above the declaration: Rust's definition reads it here.
  description: MethodDescription
  value: RsFunctionValue

  constructor(args: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super(args)

    const { context, operation } = args
    const destinationPath = this.settings.exportPath
    const methodName = this.settings.identifier.name
    const methodPath = toMethodPath(operation, methodName)

    const parameters = new OperationParameters(operation)

    const body = operation.toRequestBody(({ schema, requestBody }) =>
      new TypedParameter({
        context,
        destinationPath,
        name: BODY_PARAMETER,
        schema,
        required: requestBody.required === true,
      })
    )

    const query = parameters.query.length === 0
      ? undefined
      : new ParametersStruct({
        context,
        destinationPath,
        parameterName: QUERY_PARAMETER,
        name: toQueryName(methodName),
        label: 'query parameters',
        methodPath,
        parameters: parameters.query,
      })

    const headers = parameters.header.length === 0
      ? undefined
      : new ParametersStruct({
        context,
        destinationPath,
        parameterName: HEADERS_PARAMETER,
        name: toHeadersName(methodName),
        label: 'headers',
        methodPath,
        parameters: parameters.header,
      })

    const responseSchema = operation.toSuccessResponse()?.resolve().toSchema()

    const response = responseSchema === undefined
      ? new ResponseDiscard()
      : new ResponseDecode(
        toRsSerdeType({
          schema: responseSchema,
          required: true,
          destinationPath,
          context,
        }),
      )

    this.description = new MethodDescription(operation)

    this.value = new RsFunctionValue({
      parameters: [
        '&self',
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
        query,
        headers,
      ],
      result: new RsGeneric({
        name: 'Result',
        arguments: [response.type, ERROR_NAME],
      }),
      statements: [
        new RsChain({
          receiver: 'self.client',
          links: [
            new RequestStart(operation),
            ...parameters.path.map((named) => new PathStep(named)),
            operation.toRequestBody(({ contentType }) =>
              new BodyStep(contentType)
            ),
            query === undefined
              ? undefined
              : new ParametersStep(QUERY_PARAMETER),
            headers === undefined
              ? undefined
              : new ParametersStep(HEADERS_PARAMETER),
            response,
            '.await',
          ],
        }),
      ],
    })

    this.register({ imports: { [CLIENT_PATH]: [ERROR_NAME] } })
  }

  override toString(): string {
    return `${this.value}`
  }
}

/**
 * The comment above a method: what the document says the operation does,
 * and its route.
 */
class MethodDescription {
  paragraphs: RsList

  constructor(operation: OasOperation) {
    this.paragraphs = RsList.toParagraphs([
      operation.summary ?? operation.description,
      new Route(operation),
    ])
  }

  toString(): string {
    return `${this.paragraphs}`
  }
}

/** The method and the path of an operation, as the document writes them: `` `GET /pets/{petId}` ``. */
class Route {
  method: string
  path: string

  constructor(operation: OasOperation) {
    this.method = operation.method.toUpperCase()
    this.path = operation.path
  }

  toString(): string {
    return `\`${this.method} ${this.path}\``
  }
}

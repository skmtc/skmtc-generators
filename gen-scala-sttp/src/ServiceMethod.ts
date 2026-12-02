import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/dsl'
import type { OasOperation } from '@skmtc/core/oas'
import { ScalaChain } from '@skmtc/lang-scala/ScalaChain'
import { ScalaList } from '@skmtc/lang-scala/ScalaList'
import { ScalaMethod } from '@skmtc/lang-scala/ScalaMethod'
import { toScalaOasOperationProjectionBase } from '@skmtc/lang-scala/toScalaOasOperationProjectionBase'
import denoJson from '../deno.json' with { type: 'json' }
import { BODY, CLIENT, toMethodName } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { MethodParameter } from './MethodParameter.ts'
import { OperationParameters } from './OperationParameters.ts'
import { BodyStep, ParameterStep, RequestLine } from './RequestSteps.ts'
import { RequestType, ResponseDiscard, ResponseRead } from './ResponseSteps.ts'
import { Service } from './Service.ts'

const ServiceMethodBase = toScalaOasOperationProjectionBase<EnrichmentSchema>({
  id: denoJson.name,
  toIdentifierName: ({ operation, variant }) => toMethodName(operation, variant),
  toIdentifierType: () => ({ type: 'def' }),
  toIndex: () => Service,
})

/**
 * The method of an operation: a member of its service.
 *
 * ```scala
 * /** Find a pet by its id.
 *   *
 *   * GET /pets/{petId}
 *   *\/
 * def getApiPetsPetId(
 *   petId: Long
 * ): Request[Either[ApiError, Pet]] =
 *   client
 *     .request(Method.GET, "/pets/{petId}")
 *     .path("petId", petId)
 *     .as[Pet]
 * ```
 *
 * The parameters are each path parameter, the body, each query parameter
 * and each header: the required ones first, and then the ones that a
 * caller can leave out. The method sends nothing: it gives an sttp
 * request, which the caller sends with a backend.
 */
export class ServiceMethod extends ServiceMethodBase {
  // The comment above the declaration: Scala's definition reads it here.
  description: string
  value: ScalaMethod

  constructor(args: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super(args)

    const { context, operation } = args
    const destinationPath = this.settings.exportPath

    const parameters = new OperationParameters(operation)

    const bodyParameter = operation.toRequestBody(({ schema, requestBody }) =>
      new MethodParameter({
        context,
        destinationPath,
        name: BODY,
        schema,
        required: requestBody.required === true,
      })
    )

    const inputs = [
      ...parameters.path.map(({ parameter, name }) =>
        new MethodParameter({
          context,
          destinationPath,
          name,
          schema: parameter.toSchema(),
          required: true,
        })
      ),
      bodyParameter,
      ...[...parameters.query, ...parameters.header].map(({ parameter, name }) =>
        new MethodParameter({
          context,
          destinationPath,
          name,
          schema: parameter.toSchema(),
          required: parameter.required === true,
        })
      ),
    ]

    const responseSchema = operation.toSuccessResponse()?.resolve().toSchema()

    const response = responseSchema === undefined
      ? new ResponseDiscard()
      : new ResponseRead({ context, destinationPath, schema: responseSchema })

    this.description = `${
      ScalaList.toParagraphs([
        operation.summary ?? operation.description,
        new Route(operation),
      ])
    }`

    this.value = new ScalaMethod({
      parameters: [
        ...inputs.filter((input) => input?.required === true),
        ...inputs.filter((input) => input?.required === false),
      ],
      result: new RequestType(response),
      body: new ScalaChain({
        receiver: CLIENT,
        calls: [
          new RequestLine(operation),
          ...parameters.path.map((named) => new ParameterStep({ location: 'path', named })),
          ...parameters.query.map((named) => new ParameterStep({ location: 'query', named })),
          ...parameters.header.map((named) => new ParameterStep({ location: 'header', named })),
          operation.toRequestBody(({ contentType }) => new BodyStep(contentType)),
          response,
        ],
      }),
    })

    this.register({ imports: { 'sttp.client4': ['Request'], 'sttp.model': ['Method'] } })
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

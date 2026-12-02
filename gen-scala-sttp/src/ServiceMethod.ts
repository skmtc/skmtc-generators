import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/oasOperationTypes'
import type { OasOperation } from '@skmtc/core/OasOperation'
import { ScalaCircePlace } from '@skmtc/gen-scala-circe/ScalaCircePlace'
import { FileScope } from '@skmtc/gen-scala-circe/ScalaCirceScope'
import { ScalaChain } from '@skmtc/lang-scala/ScalaChain'
import { ScalaDoc } from '@skmtc/lang-scala/ScalaDoc'
import { ScalaList } from '@skmtc/lang-scala/ScalaList'
import { ScalaMethod } from '@skmtc/lang-scala/ScalaMethod'
import { toScalaOasOperationProjectionBase } from '@skmtc/lang-scala/toScalaOasOperationProjectionBase'
import denoJson from '../deno.json' with { type: 'json' }
import {
  BODY,
  CLIENT,
  METHOD_TYPE,
  REQUEST_TYPE,
  toBodyTypeName,
  toMethodName,
  toResponseTypeName,
} from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { MethodParameter, OperationInput } from './MethodParameter.ts'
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
 *   *
 *   * @param petId
 *   *   The id of the pet.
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
 *
 * The type of an inline body, response or parameter is declared in the
 * file of the service, with a name from the name of the method.
 */
export class ServiceMethod extends ServiceMethodBase {
  // The comment above the declaration: Scala's definition reads it here.
  doc: ScalaDoc
  value: ScalaMethod

  constructor(args: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super(args)

    const { context, operation } = args
    const destinationPath = this.settings.exportPath
    const methodName = this.settings.identifier.name

    const scope = new FileScope({ context, destinationPath })
    const parameters = new OperationParameters(operation)

    const body = operation.toRequestBody(({ schema, requestBody }) =>
      new MethodParameter({
        context,
        destinationPath,
        name: BODY,
        schema,
        required: requestBody.required === true,
        description: requestBody.description,
        place: new ScalaCircePlace({ scope, name: toBodyTypeName(methodName) }),
      })
    )

    const inputs = [
      ...parameters.path.map((named) => new OperationInput({ context, destinationPath, scope, methodName, named })),
      ...[body].flatMap((input) => input ?? []),
      ...parameters.query.map((named) => new OperationInput({ context, destinationPath, scope, methodName, named })),
      ...parameters.header.map((named) => new OperationInput({ context, destinationPath, scope, methodName, named })),
    ]

    const responseSchema = operation.toSuccessResponse()?.resolve().toSchema()

    const response = responseSchema === undefined ? new ResponseDiscard() : new ResponseRead({
      context,
      destinationPath,
      schema: responseSchema,
      place: new ScalaCircePlace({ scope, name: toResponseTypeName(methodName) }),
    })

    this.doc = new ScalaDoc({ description: new MethodSummary(operation), params: inputs })

    this.value = new ScalaMethod({
      parameters: [
        ...inputs.filter((input) => input.required),
        ...inputs.filter((input) => !input.required),
      ],
      result: new RequestType(response.type),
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

    this.register({
      imports: {
        [REQUEST_TYPE.module]: [REQUEST_TYPE.name],
        [METHOD_TYPE.module]: [METHOD_TYPE.name],
      },
    })
  }

  override toString(): string {
    return `${this.value}`
  }
}

/**
 * What a method does, for its comment: the summary of the operation, and
 * then its method and path.
 */
class MethodSummary {
  summary: string | undefined
  route: Route

  constructor(operation: OasOperation) {
    this.summary = operation.summary ?? operation.description
    this.route = new Route(operation)
  }

  toString(): string {
    return `${ScalaList.toParagraphs([this.summary, this.route])}`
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

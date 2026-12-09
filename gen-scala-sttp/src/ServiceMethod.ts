import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/oasOperationTypes'
import type { OasOperation } from '@skmtc/core/OasOperation'
import { ScalaCircePlace } from '@skmtc/gen-scala-circe/ScalaCircePlace'
import { FileScope } from '@skmtc/gen-scala-circe/ScalaCirceScope'
import { ScalaDoc } from '@skmtc/lang-scala/ScalaDoc'
import { ScalaMethod } from '@skmtc/lang-scala/ScalaMethod'
import {
  BODY,
  METHOD_TYPE,
  REQUEST_TYPE,
  toBodyTypeName,
  toResponseTypeName,
  toServiceMethodBase,
} from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { MethodParameter, OperationInput } from './MethodParameter.ts'
import { OperationParameters } from './OperationParameters.ts'
import { RequestType, ResponseDiscard, ResponseRead } from './ResponseSteps.ts'
import { Service } from './Service.ts'
import { ServiceRequest } from './ServiceRequest.ts'

const ServiceMethodBase = toServiceMethodBase(Service)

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
 * The parser makes each inline object, union and enum of two values or
 * more of a body, a response or a parameter a model, with a name from
 * its operation (`CreateApiPetsBody`). An enum of one value stays in
 * place: its enum is declared in the file of the service, with a name
 * from the name of the method.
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
      body: new ServiceRequest({ operation, parameters, response }),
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
  /** The summary and a blank line, or nothing for an operation with no summary. */
  summary: SummaryText | NoSummary
  route: Route

  constructor(operation: OasOperation) {
    this.summary = operation.summary
      .or(operation.description)
      .map((text) => new SummaryText(text))
      .valueOr(new NoSummary())
    this.route = new Route(operation)
  }

  toString(): string {
    return `${this.summary}${this.route}`
  }
}

/** The summary of an operation, and a blank line before its route. */
class SummaryText {
  text: string

  constructor(text: string) {
    this.text = text
  }

  toString(): string {
    return `${this.text}

`
  }
}

/** An operation with no summary or description: the comment holds its route only. */
class NoSummary {
  toString(): string {
    return ''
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

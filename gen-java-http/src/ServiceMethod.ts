import type { GenerateContextType } from '@skmtc/core/generate'
import { toEndpointName } from '@skmtc/core/naming'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/oasOperationTypes'
import { withVariant } from '@skmtc/core/withVariant'
import { toJacksonValue } from '@skmtc/gen-java-jackson'
import { JavaAnnotation } from '@skmtc/lang-java/JavaAnnotation'
import { JavaDoc, JavaDocParam } from '@skmtc/lang-java/JavaDoc'
import { JavaList } from '@skmtc/lang-java/JavaList'
import { JavaMethod, JavaParameter } from '@skmtc/lang-java/JavaMethod'
import { JavaName } from '@skmtc/lang-java/JavaName'
import { toJavaOasOperationProjectionBase } from '@skmtc/lang-java/toJavaOasOperationProjectionBase'
import denoJson from '../deno.json' with { type: 'json' }
import { DEPRECATED } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import {
  type NamedParameter,
  OperationParameters,
} from './OperationParameters.ts'
import {
  ParameterStep,
  RequestBody,
  RequestStatement,
  Requirement,
} from './RequestSteps.ts'
import { ResponseDecode, ResponseDiscard } from './ResponseSteps.ts'
import { Service } from './Service.ts'

const ServiceMethodBase = toJavaOasOperationProjectionBase<EnrichmentSchema>({
  id: denoJson.name,
  // From the method and the path, never from `operationId`:
  // `GET /pets/{petId}` is `getApiPetsPetId`.
  toIdentifierName: ({ operation, variant }) =>
    new JavaName(withVariant(toEndpointName(operation), variant))
      .toMemberName(),
  toIdentifierType: () => ({ type: 'method' }),
  toIndex: () => Service,
})

/**
 * The method of an operation: a member of its service.
 *
 * ```java
 * /**
 *  * Find a pet by its id.
 *  *
 *  * GET /pets/{petId}
 *  *
 *  * @param petId The id of the pet. (required)
 *  *\/
 * public Pet getApiPetsPetId(Long petId) {
 *   ApiRequest request = new ApiRequest("GET", "/pets/{petId}")
 *       .path("petId", petId);
 *
 *   return client.send(request, new TypeReference<Pet>() {});
 * }
 * ```
 *
 * The parameters are each parameter of the document (path, then query,
 * then header) and the body last. A parameter that can be absent takes
 * `null`. The method returns the value of the response when it has a
 * body.
 */
export class ServiceMethod extends ServiceMethodBase {
  method: JavaMethod

  constructor(args: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super(args)

    const { context, operation } = args
    const destinationPath = this.settings.exportPath
    const methodName = this.settings.identifier.name

    const parameters = new OperationParameters(operation)

    const body = operation.toRequestBody((
      { schema, requestBody, contentType },
    ) =>
      new RequestBody({
        context,
        destinationPath,
        methodName,
        schema,
        required: requestBody.required === true,
        contentType,
      })
    )

    const responseSchema = operation.toSuccessResponse()?.resolve().toSchema()

    const response = responseSchema === undefined
      ? new ResponseDiscard()
      : new ResponseDecode({
        context,
        destinationPath,
        methodName,
        schema: responseSchema,
      })

    this.method = new JavaMethod({
      name: methodName,
      javadoc: new JavaDoc({
        text: JavaList.toParagraphs([
          operation.summary ?? operation.description,
          new Route(operation),
        ]),
        params: [
          ...parameters.all.map(({ parameter, name }) =>
            new JavaDocParam({
              name,
              text: new Requirement(
                parameter.required === true,
                parameter.description,
              ),
            })
          ),
          body?.description,
        ],
      }),
      annotations: [
        operation.deprecated === true
          ? new JavaAnnotation({ name: DEPRECATED })
          : undefined,
      ],
      returnType: response.type,
      parameters: [
        ...parameters.all.map((named) =>
          new MethodParameter({ context, destinationPath, methodName, named })
        ),
        body?.parameter,
      ],
      statements: [
        new RequestStatement({
          operation,
          steps: [
            ...parameters.all.map((named) => new ParameterStep(named)),
            body?.step,
          ],
        }),
        response,
      ],
    })
  }

  override toString(): string {
    return `${this.method}`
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

type MethodParameterArgs = {
  context: GenerateContextType
  destinationPath: string
  /** The name of the method, which an inline enum takes its name from. */
  methodName: string
  named: NamedParameter
}

/**
 * One parameter of the document as a parameter of the method:
 * `Long petId`, `GetApiPetsStatus status`.
 *
 * Its type is the one that gen-java-jackson writes for the schema, which
 * is a class, so the parameter can be `null`. An inline enum is a nested
 * enum of the service, named from the method and the parameter.
 */
class MethodParameter extends JavaParameter {
  constructor(
    { context, destinationPath, methodName, named }: MethodParameterArgs,
  ) {
    super({
      name: named.name,
      type: toJacksonValue({
        context,
        destinationPath,
        schema: named.parameter.toSchema(),
        inlineName: new JavaName(methodName, named.parameter.name).toTypeName(),
      }),
    })
  }
}

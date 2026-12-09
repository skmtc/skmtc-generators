import type { GenerateContextType } from '@skmtc/core/generate'
import { Maybe } from '@skmtc/core/Nothing'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/oasOperationTypes'
import { toJacksonValue } from '@skmtc/gen-java-jackson'
import { JavaAnnotation } from '@skmtc/lang-java/JavaAnnotation'
import { JavaDoc, JavaDocParam } from '@skmtc/lang-java/JavaDoc'
import { JavaMethod, JavaParameter } from '@skmtc/lang-java/JavaMethod'
import { JavaTypeName } from '@skmtc/lang-java/JavaTypeName'
import {
  DEPRECATED,
  EXCEPTIONS,
  toParameterTypeName,
  toServiceMethodBase,
} from './base.ts'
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

const ServiceMethodBase = toServiceMethodBase(Service)

/**
 * The method of an operation: a member of its service.
 *
 * ```java
 * /**
 *  * Find a pet by its id.
 *  *
 *  * <p>GET /pets/{petId}
 *  *
 *  * @param petId The id of the pet. (required)
 *  * @return The pet.
 *  *\/
 * public Pet getApiPetsPetId(Long petId) throws IOException, InterruptedException {
 *   ApiRequest request = new ApiRequest("GET", "/pets/{petId}")
 *       .path("petId", petId);
 *
 *   return client.send(request, new TypeReference<Pet>() {});
 * }
 * ```
 *
 * The parameters are each parameter of the document, in the order of the
 * document, and the body last. A parameter that can be absent takes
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
        names: parameters.names,
        schema,
        required: requestBody.required === true,
        contentType,
      })
    )

    const success = operation.toSuccessResponse()?.resolve()
    const responseSchema = success?.toSchema()

    const response = responseSchema === undefined
      ? new ResponseDiscard()
      : new ResponseDecode({
        context,
        destinationPath,
        methodName,
        schema: responseSchema,
        description: Maybe.fromUndefined(success?.description),
      })

    this.method = new JavaMethod({
      name: methodName,
      javadoc: new JavaDoc({
        text: operation.summary.or(operation.description),
        paragraphs: [new Route(operation)],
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
        returns: response.description,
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
      exceptions: EXCEPTIONS.map((qualifiedName) =>
        new JavaTypeName({ context, destinationPath, qualifiedName })
      ),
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
 * `Long petId`, `GetApiPetsStatusParam status`.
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
        inlineName: toParameterTypeName(methodName, named.parameter.name),
      }),
    })
  }
}

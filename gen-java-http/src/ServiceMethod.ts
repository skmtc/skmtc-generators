import type { OasOperationProjectionConstructorArgs, Stringable } from '@skmtc/core/dsl'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasOperation, OasRef, OasSchema } from '@skmtc/core/oas'
import { toJacksonType } from '@skmtc/gen-java-jackson'
import { JavaDoc, JavaDocParam } from '@skmtc/lang-java/JavaDoc'
import { JavaList } from '@skmtc/lang-java/JavaList'
import { JavaMethod, JavaParameter } from '@skmtc/lang-java/JavaMethod'
import { JavaSnippet } from '@skmtc/lang-java/JavaSnippet'
import { toJavaOasOperationProjectionBase } from '@skmtc/lang-java/toJavaOasOperationProjectionBase'
import denoJson from '../deno.json' with { type: 'json' }
import { BODY_NAME, toMethodName, toOptionsName, toServiceName } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { OperationParameters } from './OperationParameters.ts'
import { RequestOptions } from './RequestOptions.ts'
import { BodyStep, OptionStep, PathStep, RequestStatement } from './RequestSteps.ts'
import { ResponseDecode, ResponseDiscard } from './ResponseSteps.ts'
import { Service } from './Service.ts'

const ServiceMethodBase = toJavaOasOperationProjectionBase<EnrichmentSchema>({
  id: denoJson.name,
  toIdentifierName: ({ operation, variant }) => toMethodName(operation, variant),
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
 *  * @param petId The id of the pet.
 *  *\/
 * public Pet getApiPetsPetId(Long petId) {
 *   ApiRequest request = new ApiRequest("GET", "/pets/{petId}")
 *     .path("petId", petId);
 *
 *   return client.send(request, new TypeReference<Pet>() {});
 * }
 * ```
 *
 * The parameters are each path parameter, the body, and the options: a
 * record with the query parameters and the headers. The method returns
 * the value of the response when it has a body.
 */
export class ServiceMethod extends ServiceMethodBase {
  // The doc comment above the method, and the type before its name:
  // Java's definition reads them here.
  javadoc: JavaDoc
  returnType: Stringable
  value: JavaMethod

  constructor(args: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super(args)

    const { context, operation } = args
    const destinationPath = this.settings.exportPath
    const methodName = this.settings.identifier.name

    const parameters = new OperationParameters(operation)

    const bodyParameter = operation.toRequestBody(({ schema }) =>
      new TypedParameter({ context, destinationPath, name: BODY_NAME, schema })
    )

    const body = operation.toRequestBody(({ requestBody, contentType }) =>
      new BodyStep({ required: requestBody.required === true, contentType })
    )

    const options = parameters.options.length === 0 ? undefined : new RequestOptions({
      context,
      name: toOptionsName(methodName),
      methodName: `${toServiceName(operation)}.${methodName}`,
      parameters: parameters.options,
    })

    const responseSchema = operation.toSuccessResponse()?.resolve().toSchema()

    const response = responseSchema === undefined
      ? new ResponseDiscard()
      : new ResponseDecode({ context, destinationPath, schema: responseSchema })

    this.javadoc = new JavaDoc({
      text: JavaList.toParagraphs([
        operation.summary ?? operation.description,
        new Route(operation),
      ]),
      params: parameters.path.map(({ parameter, name }) =>
        new JavaDocParam({ name, text: parameter.description })
      ),
    })

    this.value = new JavaMethod({
      returnType: response.type,
      parameters: [
        ...parameters.path.map(({ parameter, name }) =>
          new TypedParameter({ context, destinationPath, name, schema: parameter.toSchema() })
        ),
        bodyParameter,
        options,
      ],
      statements: [
        new RequestStatement({
          operation,
          steps: [
            ...parameters.path.map((named) => new PathStep(named)),
            ...parameters.query.map((named) => new OptionStep({ place: 'query', named })),
            ...parameters.header.map((named) => new OptionStep({ place: 'header', named })),
            body,
          ],
        }),
        response,
      ],
    })

    this.returnType = this.value.returnType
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
  /** The final Java name. */
  name: string
  schema: OasSchema | OasRef<'schema'>
}

/**
 * One parameter of a method: `Long petId`, `NewPet body`.
 *
 * Its type is the one that gen-java-jackson writes for the schema, so a
 * `$ref` is the name of its model.
 */
class TypedParameter extends JavaSnippet {
  parameter: JavaParameter

  constructor({ context, destinationPath, name, schema }: TypedParameterArgs) {
    super({ context })

    this.parameter = new JavaParameter({
      name,
      type: toJacksonType({ schema, required: true, destinationPath, context }),
    })
  }

  override toString(): string {
    return `${this.parameter}`
  }
}

import type {
  OasOperationProjectionConstructorArgs,
  Stringable,
} from '@skmtc/core/dsl'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasOperation, OasRef, OasSchema } from '@skmtc/core/oas'
import { toCsStjType } from '@skmtc/gen-csharp-stj'
import { CsList } from '@skmtc/lang-csharp/CsList'
import { CsMethodValue } from '@skmtc/lang-csharp/CsMethodValue'
import { CsParameter } from '@skmtc/lang-csharp/CsParameter'
import { CsSnippet } from '@skmtc/lang-csharp/CsSnippet'
import { toCsOasOperationProjectionBase } from '@skmtc/lang-csharp/toCsOasOperationProjectionBase'
import denoJson from '../deno.json' with { type: 'json' }
import { BODY_PARAMETER, CANCELLATION_PARAMETER, toMethodName } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { OperationParameters } from './OperationParameters.ts'
import { BodyStep, ParameterStep, RequestStatement } from './RequestSteps.ts'
import { ResponseRead, ResponseVoid } from './ResponseSteps.ts'
import { Service } from './Service.ts'

const ServiceMethodBase = toCsOasOperationProjectionBase<EnrichmentSchema>({
  id: denoJson.name,
  toIdentifierName: ({ operation, variant }) =>
    toMethodName(operation, variant),
  toIdentifierType: () => ({ type: 'method' }),
  toIndex: () => Service,
})

/**
 * The method of an operation: a member of its service.
 *
 * ```csharp
 * /// <summary>
 * /// Find a pet by its id.
 * ///
 * /// GET /pets/{petId}
 * /// </summary>
 * public Task<Pet> GetApiPetsPetIdAsync(long petId, CancellationToken cancellationToken = default)
 * {
 *     var request = new ApiRequest(HttpMethod.Get, "/pets/{petId}")
 *         .WithPath("petId", petId);
 *
 *     return client.SendAsync<Pet>(request, cancellationToken);
 * }
 * ```
 *
 * The parameters are each path parameter, the body, each query parameter
 * and each header, and the cancellation token. C# takes a parameter that
 * can be absent only after each one that cannot, so the required ones
 * come first.
 */
export class ServiceMethod extends ServiceMethodBase {
  // The comment above the declaration: C#'s definition reads it here.
  description: string
  // The type before the name of the method: C#'s definition reads it here.
  returnType: Stringable
  value: CsMethodValue

  constructor(args: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super(args)

    const { context, operation } = args
    const destinationPath = this.settings.exportPath

    const parameters = new OperationParameters(operation)

    const inputs = [
      ...parameters.path.map(({ parameter, name }) =>
        new TypedParameter({
          context,
          destinationPath,
          name,
          schema: parameter.toSchema(),
          required: true,
        })
      ),
      operation.toRequestBody(({ schema, requestBody }) =>
        new TypedParameter({
          context,
          destinationPath,
          name: BODY_PARAMETER,
          schema,
          required: requestBody.required === true,
        })
      ),
      ...[...parameters.query, ...parameters.header].map((
        { parameter, name },
      ) =>
        new TypedParameter({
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
      ? new ResponseVoid({ context, destinationPath })
      : new ResponseRead({
        context,
        destinationPath,
        schema: responseSchema,
      })

    this.description = `${
      CsList.toParagraphs([
        operation.summary ?? operation.description,
        new Route(operation),
      ])
    }`

    this.returnType = response.returnType

    this.value = new CsMethodValue({
      parameters: [
        ...inputs.filter((input) => input?.required === true),
        ...inputs.filter((input) => input?.required === false),
        new CsParameter({
          name: CANCELLATION_PARAMETER,
          type: 'CancellationToken',
          defaultValue: 'default',
        }),
      ],
      statements: [
        new RequestStatement({
          context,
          destinationPath,
          operation,
          steps: [
            ...parameters.path.map((named) => new ParameterStep(named)),
            ...parameters.query.map((named) => new ParameterStep(named)),
            ...parameters.header.map((named) => new ParameterStep(named)),
            operation.toRequestBody(({ requestBody, contentType }) =>
              new BodyStep({
                required: requestBody.required === true,
                contentType,
              })
            ),
          ],
        }),
        response,
      ],
    })

    // `CancellationToken` is a type of this namespace.
    this.register({ imports: ['System.Threading'] })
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
  /** The final C# name. */
  name: string
  schema: OasSchema | OasRef<'schema'>
  required: boolean
}

/**
 * One parameter of a method: `long petId`, `NewPet body`,
 * `long? limit = null`.
 *
 * Its type is the one that gen-csharp-stj writes for the schema, so a
 * `$ref` is the name of its model, and a parameter that can be absent has
 * `?` and is `null` when the caller leaves it out.
 */
class TypedParameter extends CsSnippet {
  /** Whether the caller must give a value. */
  required: boolean
  parameter: CsParameter

  constructor(
    { context, destinationPath, name, schema, required }: TypedParameterArgs,
  ) {
    super({ context })

    this.required = required

    this.parameter = new CsParameter({
      name,
      type: toCsStjType({ schema, required, destinationPath, context }),
      defaultValue: required ? undefined : 'null',
    })
  }

  override toString(): string {
    return `${this.parameter}`
  }
}

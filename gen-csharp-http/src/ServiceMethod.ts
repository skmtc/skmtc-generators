import type { GenerateContextType } from '@skmtc/core/generate'
import { toEndpointName } from '@skmtc/core/naming'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/oasOperationTypes'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { Stringable } from '@skmtc/core/Stringable'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { withVariant } from '@skmtc/core/withVariant'
import { toCsStjType } from '@skmtc/gen-csharp-stj'
import type { CsDeclared } from '@skmtc/lang-csharp/CsDefinition'
import { CsList } from '@skmtc/lang-csharp/CsList'
import { CsMethodValue } from '@skmtc/lang-csharp/CsMethodValue'
import { CsName } from '@skmtc/lang-csharp/CsName'
import { CsSnippet } from '@skmtc/lang-csharp/CsSnippet'
import { toCsOasOperationProjectionBase } from '@skmtc/lang-csharp/toCsOasOperationProjectionBase'
import denoJson from '../deno.json' with { type: 'json' }
import { BODY_PARAMETER, CANCELLATION_PARAMETER } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { OperationParameters } from './OperationParameters.ts'
import { RequestStatement } from './RequestSteps.ts'
import { ResponseRead, ResponseVoid } from './ResponseSteps.ts'
import { Service } from './Service.ts'

const ServiceMethodBase = toCsOasOperationProjectionBase<EnrichmentSchema>({
  id: denoJson.name,
  // The method of an operation, from its method and path, never from
  // `operationId`: `GET /pets/{petId}` is `GetApiPetsPetIdAsync`. A method
  // that returns a task has the suffix `Async`.
  toIdentifierName: ({ operation, variant }) =>
    `${
      new CsName(withVariant(toEndpointName(operation), variant)).toPascal()
    }Async`,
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
 */
export class ServiceMethod extends ServiceMethodBase implements CsDeclared {
  // The comment above the declaration and the type before the name of
  // the method: C#'s definition reads them here.
  description: CsList
  returnType: Stringable
  value: CsMethodValue

  constructor(args: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super(args)

    const { context, operation } = args
    const destinationPath = this.settings.exportPath

    const parameters = new OperationParameters(operation)
    const responseSchema = operation.toSuccessResponse()?.resolve().toSchema()

    const response = responseSchema === undefined
      ? new ResponseVoid({ context, destinationPath })
      : new ResponseRead({
        context,
        destinationPath,
        schema: responseSchema,
      })

    this.description = CsList.toParagraphs([
      operation.summary ?? operation.description,
      new Route(operation),
    ])

    this.returnType = response.returnType

    this.value = new CsMethodValue({
      parameters: [
        ...new MethodInputs({ context, destinationPath, operation, parameters })
          .parameters,
        new CancellationParameter({ context, destinationPath }),
      ],
      statements: [
        new RequestStatement({
          context,
          destinationPath,
          operation,
          parameters,
        }),
        response,
      ],
    })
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

type MethodInputsArgs = {
  context: GenerateContextType
  destinationPath: string
  operation: OasOperation
  parameters: OperationParameters
}

/**
 * The parameters of a method that the document gives:
 * `long petId, NewPet body, long? limit = null`. It renders nothing: the
 * method reads `parameters`.
 *
 * They are each path parameter, the body, each query parameter and each
 * header. C# takes a parameter that can be absent only after each one
 * that cannot, so the required ones come first.
 */
class MethodInputs {
  parameters: (TypedParameter | undefined)[]

  constructor(
    { context, destinationPath, operation, parameters }: MethodInputsArgs,
  ) {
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

    this.parameters = [
      ...inputs.filter((input) => input?.required === true),
      ...inputs.filter((input) => input?.required === false),
    ]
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
 * `$ref` to a model is the name of the model, and a parameter that can be
 * absent has `?` and is `null` when the caller leaves it out.
 */
class TypedParameter extends CsSnippet {
  name: string
  type: TypeSystemValue
  /** Whether the caller must give a value. */
  required: boolean

  constructor(
    { context, destinationPath, name, schema, required }: TypedParameterArgs,
  ) {
    super({ context })

    this.name = name
    this.required = required
    this.type = toCsStjType({ schema, required, destinationPath, context })
  }

  override toString(): string {
    return this.required
      ? `${this.type} ${this.name}`
      : `${this.type} ${this.name} = null`
  }
}

type CancellationParameterArgs = {
  context: GenerateContextType
  destinationPath: string
}

/**
 * The parameter that stops a request, which each method takes last:
 * `CancellationToken cancellationToken = default`.
 */
class CancellationParameter extends CsSnippet {
  constructor({ context, destinationPath }: CancellationParameterArgs) {
    super({ context })

    // `CancellationToken` is a type of this namespace.
    this.register({ imports: ['System.Threading'], destinationPath })
  }

  override toString(): string {
    return `CancellationToken ${CANCELLATION_PARAMETER} = default`
  }
}

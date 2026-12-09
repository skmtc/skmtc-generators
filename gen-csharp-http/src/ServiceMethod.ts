import type { GenerateContextType } from '@skmtc/core/generate'
import { type Maybe, nothing } from '@skmtc/core/Nothing'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/oasOperationTypes'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { Stringable } from '@skmtc/core/Stringable'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { toCsStjType } from '@skmtc/gen-csharp-stj/CsStj'
import type { CsDeclared } from '@skmtc/lang-csharp/CsDefinition'
import { CsMethodValue } from '@skmtc/lang-csharp/CsMethodValue'
import { CsParameter } from '@skmtc/lang-csharp/CsParameter'
import { CsSnippet } from '@skmtc/lang-csharp/CsSnippet'
import {
  BODY_PARAMETER,
  CANCELLATION_PARAMETER,
  toServiceMethodBase,
} from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { OperationParameters } from './OperationParameters.ts'
import { RequestStatement } from './RequestSteps.ts'
import { ResponseRead, ResponseVoid } from './ResponseSteps.ts'
import { Service } from './Service.ts'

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
 * `base.ts` has the name of the method. The service is given here, where
 * its class is in scope.
 */
export class ServiceMethod extends toServiceMethodBase(() => Service)
  implements CsDeclared {
  // The comment above the declaration and the type before the name of
  // the method: C#'s definition reads them here.
  description: MethodSummary
  remarks: Maybe<string>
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

    const text = new OperationText(operation)

    this.description = new MethodSummary({
      summary: text.summary,
      route: new Route(operation),
    })

    this.remarks = text.remarks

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

/**
 * What the document says about an operation in words. It renders nothing:
 * the method reads the two texts.
 *
 * An operation has a short `summary` and a longer `description`. With
 * both, the description is the remarks of the comment. With one, that one
 * is the summary of the comment. A description that repeats the summary
 * is not written a second time.
 */
class OperationText {
  summary: Maybe<string>
  remarks: Maybe<string>

  constructor(operation: OasOperation) {
    this.summary = operation.summary.or(operation.description)

    this.remarks = operation.summary.map((summary) =>
      operation.description.map((description) =>
        description === summary ? nothing : description
      )
    )
  }
}

type MethodSummaryArgs = {
  summary: Maybe<string>
  route: Route
}

/**
 * The summary of the comment of a method: the text of the operation, and
 * its route below it. An operation with no text has the route only.
 *
 * ```csharp
 * /// Find a pet by its id.
 * ///
 * /// GET /pets/{petId}
 * ```
 */
class MethodSummary {
  summary: Maybe<string>
  route: Route

  constructor({ summary, route }: MethodSummaryArgs) {
    this.summary = summary
    this.route = route
  }

  toString(): string {
    return this.summary
      .map((summary) =>
        `${summary}

${this.route}`
      )
      .valueOr(`${this.route}`)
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
  type: TypeSystemValue
  /** Whether the caller must give a value. */
  required: boolean
  parameter: CsParameter

  constructor(
    { context, destinationPath, name, schema, required }: TypedParameterArgs,
  ) {
    super({ context })

    this.required = required
    this.type = toCsStjType({ schema, required, destinationPath, context })

    this.parameter = new CsParameter({
      name,
      type: this.type,
      defaultValue: required ? undefined : 'null',
    })
  }

  override toString(): string {
    return `${this.parameter}`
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
  parameter: CsParameter

  constructor({ context, destinationPath }: CancellationParameterArgs) {
    super({ context })

    this.parameter = new CsParameter({
      name: CANCELLATION_PARAMETER,
      type: 'CancellationToken',
      defaultValue: 'default',
    })

    // `CancellationToken` is a type of this namespace.
    this.register({ imports: ['System.Threading'], destinationPath })
  }

  override toString(): string {
    return `${this.parameter}`
  }
}

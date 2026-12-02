import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/dsl'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasOperation, OasRef, OasSchema } from '@skmtc/core/oas'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { toSwiftCodableType } from '@skmtc/gen-swift-codable'
import { SwiftFunctionValue } from '@skmtc/lang-swift/SwiftFunctionValue'
import { SwiftParameter } from '@skmtc/lang-swift/SwiftInitializer'
import { SwiftList } from '@skmtc/lang-swift/SwiftList'
import { SwiftSnippet } from '@skmtc/lang-swift/SwiftSnippet'
import { toSwiftOasOperationProjectionBase } from '@skmtc/lang-swift/toSwiftOasOperationProjectionBase'
import denoJson from '../deno.json' with { type: 'json' }
import { BODY, toMethodName } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import {
  type NamedParameter,
  OperationParameters,
} from './OperationParameters.ts'
import {
  BodyStep,
  NewRequest,
  ParameterStep,
  SendStatement,
} from './RequestSteps.ts'
import { Service } from './Service.ts'

const ServiceMethodBase = toSwiftOasOperationProjectionBase<EnrichmentSchema>({
  id: denoJson.name,
  toIdentifierName: ({ operation, variant }) =>
    toMethodName(operation, variant),
  toIdentifierType: () => ({ type: 'func' }),
  toIndex: () => Service,
})

/**
 * The method of an operation: a member of its service.
 *
 * ```swift
 * /// Find a pet by its id.
 * ///
 * /// GET /pets/{petId}
 * public func getApiPetsPetId(petId: Int) async throws -> Pet {
 *     try await client.send(
 *         APIRequest(method: "GET", path: "/pets/{petId}")
 *             .path("petId", petId)
 *     )
 * }
 * ```
 *
 * The parameters are each path parameter, each query parameter, each
 * header and the body. A parameter that can be absent has the default
 * `nil`, so a caller names only the values that it has. The result is
 * the value of the response when it has a body.
 */
export class ServiceMethod extends ServiceMethodBase {
  // The comment above the declaration: Swift's definition reads it here.
  description: string
  value: SwiftFunctionValue

  constructor(args: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super(args)

    const { context, operation } = args
    const destinationPath = this.settings.exportPath

    const parameters = new OperationParameters(operation)

    const responseSchema = operation.toSuccessResponse()?.resolve().toSchema()

    this.description = `${
      SwiftList.toParagraphs([
        operation.summary ?? operation.description,
        new Route(operation),
      ])
    }`

    this.value = new SwiftFunctionValue({
      parameters: [
        ...[...parameters.path, ...parameters.query, ...parameters.header].map((
          named,
        ) => new MethodParameter({ context, destinationPath, named })),
        operation.toRequestBody(({ schema, requestBody }) =>
          new TypedParameter({
            context,
            destinationPath,
            name: BODY,
            schema,
            required: requestBody.required === true,
          })
        ),
      ],
      isAsync: true,
      throws: true,
      result: responseSchema === undefined ? undefined : new ResponseType({
        context,
        destinationPath,
        schema: responseSchema,
      }),
      statements: [
        new SendStatement({
          request: new NewRequest(operation),
          steps: [
            ...parameters.path.map((named) =>
              new ParameterStep({ place: 'path', named })
            ),
            ...parameters.query.map((named) =>
              new ParameterStep({ place: 'query', named })
            ),
            ...parameters.header.map((named) =>
              new ParameterStep({ place: 'header', named })
            ),
            operation.toRequestBody(({ contentType }) =>
              new BodyStep({ contentType })
            ),
          ],
        }),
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

type MethodParameterArgs = {
  context: GenerateContextType
  destinationPath: string
  named: NamedParameter
}

/**
 * A parameter of the document as a parameter of a method: `petId: Int`,
 * `limit: Int? = nil`.
 */
class MethodParameter extends SwiftSnippet {
  parameter: TypedParameter

  constructor({ context, destinationPath, named }: MethodParameterArgs) {
    super({ context })

    this.parameter = new TypedParameter({
      context,
      destinationPath,
      name: named.name,
      schema: named.parameter.toSchema(),
      // A path always has a value for each of its parts.
      required: named.parameter.location === 'path' ||
        named.parameter.required === true,
    })
  }

  override toString(): string {
    return `${this.parameter}`
  }
}

type TypedParameterArgs = {
  context: GenerateContextType
  destinationPath: string
  /** The final Swift name. */
  name: string
  schema: OasSchema | OasRef<'schema'>
  required: boolean
}

/**
 * One parameter of a method: `petId: Int`, `body: NewPet`.
 *
 * Its type is the one that gen-swift-codable writes for the schema, so a
 * `$ref` is the name of its model. A parameter that can be absent is an
 * optional with the default `nil`.
 */
class TypedParameter extends SwiftSnippet {
  parameter: SwiftParameter

  constructor(
    { context, destinationPath, name, schema, required }: TypedParameterArgs,
  ) {
    super({ context })

    this.parameter = new SwiftParameter({
      name,
      type: toSwiftCodableType({ schema, required, destinationPath, context }),
      defaultValue: required ? undefined : 'nil',
    })
  }

  override toString(): string {
    return `${this.parameter}`
  }
}

type ResponseTypeArgs = {
  context: GenerateContextType
  destinationPath: string
  schema: OasSchema | OasRef<'schema'>
}

/** The type of the value of a response: `Pet`, `[Pet]`. */
class ResponseType extends SwiftSnippet {
  type: TypeSystemValue

  constructor({ context, destinationPath, schema }: ResponseTypeArgs) {
    super({ context })

    this.type = toSwiftCodableType({
      schema,
      required: true,
      destinationPath,
      context,
    })
  }

  override toString(): string {
    return `${this.type}`
  }
}

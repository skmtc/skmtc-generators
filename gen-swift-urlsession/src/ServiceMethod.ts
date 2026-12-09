import { List } from '@skmtc/core/List'
import { type Maybe, nothing } from '@skmtc/core/Nothing'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/oasOperationTypes'
import { SwiftCodableType } from '@skmtc/gen-swift-codable'
import {
  type SwiftAttributed,
  SwiftAttributes,
  SwiftDeprecated,
} from '@skmtc/lang-swift/SwiftAttributes'
import { SwiftComment } from '@skmtc/lang-swift/SwiftComment'
import type { SwiftDocumented } from '@skmtc/lang-swift/SwiftDefinition'
import { SwiftFunctionValue } from '@skmtc/lang-swift/SwiftFunctionValue'
import { toSwiftOasOperationProjectionBase } from '@skmtc/lang-swift/toSwiftOasOperationProjectionBase'
import denoJson from '../deno.json' with { type: 'json' }
import {
  DEPRECATED_MESSAGE,
  toMethodIdentifierName,
  toMethodIdentifierType,
  toMethodIndex,
  toResponseTypeName,
} from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { MethodErrors } from './MethodErrors.ts'
import { MethodParameters, type ParameterDoc } from './MethodParameters.ts'
import { SendStatement } from './SendStatement.ts'

const ServiceMethodBase = toSwiftOasOperationProjectionBase<EnrichmentSchema>({
  id: denoJson.name,
  toIdentifierName: toMethodIdentifierName,
  toIdentifierType: toMethodIdentifierType,
  toIndex: toMethodIndex,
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
 * header and the body, with the required ones first. A parameter that
 * can be absent has the default `nil`, so a caller names only the values
 * that it has. The result is the value of the response when it has a
 * body.
 *
 * The parser makes an inline object, union or enum of the operation a
 * component, named after the method: `GetApiPetsResponse`.
 * gen-swift-codable renders it as a model in a file of its own. An enum
 * of one value stays in place: gen-swift-codable declares it in the
 * file of the service (see its `SwiftCodableType`).
 *
 * An operation that the document marks `deprecated` gets
 * `@available(*, deprecated, message: "Deprecated in the API document.")`
 * above the method.
 */
export class ServiceMethod extends ServiceMethodBase
  implements SwiftDocumented, SwiftAttributed {
  // The comment and the attributes above the declaration: Swift's
  // definition reads them here.
  comment: SwiftComment
  attributes: SwiftAttributes
  value: SwiftFunctionValue

  constructor(args: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super(args)

    const { context, operation } = args
    const destinationPath = this.settings.exportPath

    const methodName = this.settings.identifier.name

    const parameters = new MethodParameters({
      context,
      destinationPath,
      operation,
      methodName,
    })

    const responseSchema = operation.toSuccessResponse()?.resolve().toSchema()

    this.comment = new SwiftComment(
      new MethodComment({
        operation,
        docs: parameters.signature.map(({ doc }) => doc),
        errors: new MethodErrors({
          context,
          destinationPath,
          operation,
          methodName,
        }),
      }),
    )

    this.attributes = new SwiftAttributes([
      operation.deprecated === true
        ? new SwiftDeprecated(DEPRECATED_MESSAGE)
        : undefined,
    ])

    this.value = new SwiftFunctionValue({
      parameters: parameters.signature,
      isAsync: true,
      throws: true,
      result: responseSchema === undefined ? undefined : new SwiftCodableType({
        context,
        destinationPath,
        schema: responseSchema,
        required: true,
        name: toResponseTypeName(methodName),
      }),
      statements: [
        new SendStatement({
          operation,
          steps: parameters.all.map(({ step }) => step),
        }),
      ],
    })
  }

  override toString(): string {
    return `${this.value}`
  }
}

type MethodCommentArgs = {
  operation: OasOperation
  /** The line of each parameter that the document describes. */
  docs: Maybe<ParameterDoc>[]
  /** The line that names the model of each error response. */
  errors: MethodErrors
}

/**
 * The text of the comment above a method: what the operation does, its
 * method and path as the document writes them, and its parameters.
 *
 * ```swift
 * /// Find a pet by its id.
 * ///
 * /// GET /pets/{petId}
 * ///
 * /// - Parameter petId: The id of the pet.
 * /// - Throws: `APIError` for a status outside 200 to 299. The document gives its body as `ErrorBody` for 404.
 * ```
 *
 * The comment leaves out a blank line at its start and at its end, so an
 * operation with no summary starts with its route.
 */
class MethodComment {
  summary: Maybe<string>
  method: string
  path: string
  // The lines that DocC reads as sections: each parameter, then what the
  // method throws when the document names a model for it.
  sections: List<ParameterDoc | MethodErrors>

  constructor({ operation, docs, errors }: MethodCommentArgs) {
    this.summary = operation.summary.or(operation.description)
    this.method = operation.method.toUpperCase()
    this.path = operation.path
    this.sections = new List<ParameterDoc | MethodErrors>([
      ...docs,
      errors.bodies.values.length === 0 ? nothing : errors,
    ], '\n')
  }

  toString(): string {
    return `${this.summary}

${this.method} ${this.path}

${this.sections}`
  }
}

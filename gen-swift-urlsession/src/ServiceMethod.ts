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
import { SwiftList } from '@skmtc/lang-swift/SwiftList'
import { toSwiftOasOperationProjectionBase } from '@skmtc/lang-swift/toSwiftOasOperationProjectionBase'
import denoJson from '../deno.json' with { type: 'json' }
import {
  toMethodIdentifierName,
  toMethodIdentifierType,
  toMethodIndex,
  toResponseTypeName,
} from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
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
 * An inline object of the operation is a struct in the file of the
 * service, named after the method: `GetApiPetsResponse`.
 * gen-swift-codable declares it: see its `SwiftCodableType`.
 *
 * An operation that the document marks `deprecated` gets
 * `@available(*, deprecated)` above the method.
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
      }),
    )

    this.attributes = new SwiftAttributes([
      operation.deprecated === true ? new SwiftDeprecated() : undefined,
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
  docs: (ParameterDoc | undefined)[]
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
 * ```
 *
 * The comment leaves out a blank line at its start and at its end, so an
 * operation with no summary starts with its route.
 */
class MethodComment {
  summary: string
  method: string
  path: string
  parameters: SwiftList<ParameterDoc>

  constructor({ operation, docs }: MethodCommentArgs) {
    this.summary = operation.summary ?? operation.description ?? ''
    this.method = operation.method.toUpperCase()
    this.path = operation.path
    this.parameters = SwiftList.toLines(docs)
  }

  toString(): string {
    return `${this.summary}

${this.method} ${this.path}

${this.parameters}`
  }
}

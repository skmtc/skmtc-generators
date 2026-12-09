import { Maybe } from '@skmtc/core/Nothing'
import type { OasOperationIndexConstructorArgs } from '@skmtc/core/toOasOperationIndexBase'
import { SwiftArgument, SwiftCall } from '@skmtc/lang-swift/SwiftCall'
import { SwiftComment } from '@skmtc/lang-swift/SwiftComment'
import { SwiftComputedProperty } from '@skmtc/lang-swift/SwiftComputedProperty'
import type { SwiftDocumented } from '@skmtc/lang-swift/SwiftDefinition'
import { SwiftExtension } from '@skmtc/lang-swift/SwiftExtension'
import { SwiftMemberSet } from '@skmtc/lang-swift/SwiftMemberSet'
import { SwiftProperty } from '@skmtc/lang-swift/SwiftProperty'
import { SwiftTypeBody } from '@skmtc/lang-swift/SwiftTypeBody'
import { toSwiftOasOperationIndexBase } from '@skmtc/lang-swift/toSwiftOasOperationIndexBase'
import denoJson from '../deno.json' with { type: 'json' }
import {
  CLIENT,
  CLIENT_PROPERTY,
  SELF,
  SERVICE_PROTOCOLS,
  toAccessorName,
  toServiceExportPath,
  toServiceIdentifierName,
  toServiceIdentifierType,
  toTag,
} from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'

const ServiceBase = toSwiftOasOperationIndexBase<EnrichmentSchema>({
  id: denoJson.name,
  toIdentifierName: toServiceIdentifierName,
  toIdentifierType: toServiceIdentifierType,
  toExportPath: toServiceExportPath,
})

/**
 * The service of one tag: a struct with one method for each of its
 * operations, and the property of the client that gives it.
 *
 * ```swift
 * /// Everything about your pets.
 * public struct PetsService: Sendable {
 *     let client: APIClient
 *
 *     public func getApiPets(…) async throws -> [Pet] { … }
 * }
 *
 * extension APIClient {
 *     /// Everything about your pets.
 *     public var pets: PetsService { PetsService(client: self) }
 * }
 * ```
 *
 * The struct has one stored property: the client that sends its
 * requests. Swift writes the initializer of the struct for its own
 * module, where the client makes the service. A caller writes
 * `client.pets.getApiPets()`.
 */
export class Service extends ServiceBase implements SwiftDocumented {
  // The comment above the declaration: Swift's definition reads it here.
  comment: SwiftComment
  body: SwiftTypeBody
  accessor: SwiftExtension

  constructor(args: OasOperationIndexConstructorArgs<EnrichmentSchema>) {
    super(args)

    const { context, operation } = args

    const document = context.document.type === 'oas'
      ? context.document.value
      : undefined

    const description = Maybe.fromUndefined(
      document?.tags.find((tag) => tag.name === toTag(operation)),
    ).map((tag) => tag.description)

    const serviceName = this.settings.identifier.name

    this.comment = new SwiftComment(description)

    // The member set reads `definitions` when it renders: the methods
    // arrive after this constructor.
    this.body = new SwiftTypeBody({
      inherits: SERVICE_PROTOCOLS,
      members: [
        new SwiftProperty({
          name: CLIENT_PROPERTY,
          type: CLIENT,
          exported: false,
          constant: true,
        }),
        new SwiftMemberSet(this.definitions),
      ],
    })

    this.accessor = new SwiftExtension({
      type: CLIENT,
      members: [
        new SwiftComputedProperty({
          name: toAccessorName(operation),
          type: serviceName,
          value: new SwiftCall({
            callee: serviceName,
            arguments: [
              new SwiftArgument({ label: CLIENT_PROPERTY, value: SELF }),
            ],
          }),
          description,
        }),
      ],
    })
  }

  override toString(): string {
    return `${this.body}

${this.accessor}`
  }
}

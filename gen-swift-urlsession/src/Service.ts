import { Maybe, nothing, Present } from '@skmtc/core/Nothing'
import type { IndexConstructorArgs } from '@skmtc/core/toIndexBase'
import { SwiftArgument, SwiftCall } from '@skmtc/lang-swift/SwiftCall'
import { SwiftComputedProperty } from '@skmtc/lang-swift/SwiftComputedProperty'
import { SwiftExtension } from '@skmtc/lang-swift/SwiftExtension'
import { SwiftMemberSet } from '@skmtc/lang-swift/SwiftMemberSet'
import { SwiftProperty } from '@skmtc/lang-swift/SwiftProperty'
import { SwiftTypeBody } from '@skmtc/lang-swift/SwiftTypeBody'
import {
  CLIENT,
  CLIENT_PROPERTY,
  SELF,
  SERVICE_PROTOCOLS,
  ServiceBase,
  type ServiceParams,
  toServiceName,
} from './base.ts'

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
export class Service extends ServiceBase {
  // The comment above the declaration: Swift's definition reads it here.
  description: Maybe<string>
  body: SwiftTypeBody
  accessor: SwiftExtension

  constructor(args: IndexConstructorArgs<ServiceParams>) {
    super(args)

    const { context, params } = args

    this.description = Maybe.fromUndefined(
      context.document.value.tags.find((tag) => toServiceName(tag.name) === params.serviceName),
    ).map((tag) => tag.description)

    const serviceName = this.settings.identifier.name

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
          description: nothing,
        }),
        new SwiftMemberSet(this.definitions),
      ],
    })

    this.accessor = new SwiftExtension({
      type: CLIENT,
      members: [
        new SwiftComputedProperty({
          name: params.accessorName,
          type: serviceName,
          value: new SwiftCall({
            callee: serviceName,
            arguments: [
              new SwiftArgument({
                label: new Present(CLIENT_PROPERTY),
                value: SELF,
              }),
            ],
          }),
          description: this.description,
        }),
      ],
    })
  }

  override toString(): string {
    return `${this.body}

${this.accessor}`
  }
}

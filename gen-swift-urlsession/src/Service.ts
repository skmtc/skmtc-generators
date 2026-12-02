// No own-path export in core for OasOperationIndexConstructorArgs.
import type { OasOperationIndexConstructorArgs } from '@skmtc/core'
import { SwiftBlock } from '@skmtc/lang-swift/SwiftBlock'
import { SwiftComment } from '@skmtc/lang-swift/SwiftComment'
import { SwiftMemberSet } from '@skmtc/lang-swift/SwiftMemberSet'
import { SwiftTypeBody } from '@skmtc/lang-swift/SwiftTypeBody'
import { toSwiftOasOperationIndexBase } from '@skmtc/lang-swift/toSwiftOasOperationIndexBase'
import denoJson from '../deno.json' with { type: 'json' }
import {
  CLIENT,
  toAccessorName,
  toServiceName,
  toServicePath,
  toTag,
} from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'

const ServiceBase = toSwiftOasOperationIndexBase<EnrichmentSchema>({
  id: denoJson.name,
  toIdentifierName: ({ operation }) => toServiceName(operation),
  toIdentifierType: () => ({ type: 'struct' }),
  toExportPath: ({ operation }) => toServicePath(operation),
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
 */
export class Service extends ServiceBase {
  // The comment above the declaration: Swift's definition reads it here.
  description: string | undefined
  body: SwiftTypeBody
  accessor: ServiceAccessor

  constructor(args: OasOperationIndexConstructorArgs<EnrichmentSchema>) {
    super(args)

    const { context, operation } = args

    const document = context.document.type === 'oas'
      ? context.document.value
      : undefined

    this.description = document?.tags?.find((tag) =>
      tag.name === toTag(operation)
    )?.description

    // The member set reads `definitions` when it renders: the methods
    // arrive after this constructor.
    this.body = new SwiftTypeBody({
      inherits: ['Sendable'],
      members: [new ClientProperty(), new SwiftMemberSet(this.definitions)],
    })

    this.accessor = new ServiceAccessor({
      name: toAccessorName(operation),
      serviceName: this.settings.identifier.name,
      description: this.description,
    })
  }

  override toString(): string {
    return `${this.body}

${this.accessor}`
  }
}

/**
 * The one stored property of a service: the client that sends its
 * requests. Swift writes the initializer of the struct for its own
 * module, where the client makes the service.
 */
class ClientProperty {
  toString(): string {
    return `let client: ${CLIENT}`
  }
}

type ServiceAccessorArgs = {
  /** The property of the client: `pets`. */
  name: string
  serviceName: string
  description: string | undefined
}

/**
 * The property of the client that gives a service, declared beside the
 * service: a caller writes `client.pets.getApiPets()`.
 *
 * ```swift
 * extension APIClient {
 *     /// Everything about your pets.
 *     public var pets: PetsService { PetsService(client: self) }
 * }
 * ```
 */
class ServiceAccessor {
  members: SwiftBlock

  constructor(args: ServiceAccessorArgs) {
    this.members = new SwiftBlock([new ServiceProperty(args)])
  }

  toString(): string {
    return `extension ${CLIENT} ${this.members}`
  }
}

/** The computed property of an accessor, with its comment above it. */
class ServiceProperty {
  comment: SwiftComment
  name: string
  serviceName: string

  constructor({ name, serviceName, description }: ServiceAccessorArgs) {
    this.comment = new SwiftComment(description)
    this.name = name
    this.serviceName = serviceName
  }

  toString(): string {
    return `${this.comment}public var ${this.name}: ${this.serviceName} { ${this.serviceName}(client: self) }`
  }
}

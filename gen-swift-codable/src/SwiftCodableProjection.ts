import type { ContentSettings } from '@skmtc/core/dsl'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { RefParts } from '@skmtc/core/refFns'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { createTypealias } from '@skmtc/lang-swift/createIdentifier'
import { SwiftCodableBase } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { toSwiftCodableDeclaration, toSwiftCodableType } from './SwiftCodable.ts'

type ConstructorArgs = {
  context: GenerateContextType
  destinationPath: string
  ref: RefParts
  settings: ContentSettings<EnrichmentSchema>
}

/**
 * One model: a struct for an object with properties, an enum for a
 * string with an `enum`, and a type alias for any other schema.
 *
 * ```swift
 * /// An order.
 * public struct Order: Codable, Hashable, Sendable { … }
 *
 * public enum OrderStatus: String, Codable, Hashable, Sendable, CaseIterable { … }
 *
 * public typealias Metadata = [String: String]
 * ```
 */
export class SwiftCodableProjection extends SwiftCodableBase {
  value: TypeSystemValue
  // The comment above the declaration: Swift's definition reads it here.
  description: string | undefined

  constructor({ context, ref, settings, destinationPath }: ConstructorArgs) {
    super({ context, ref, settings })

    const schema = context.resolveSchemaRefOnce(ref)

    this.description = 'description' in schema ? schema.description : undefined

    this.value = toSwiftCodableDeclaration({
      schema,
      required: true,
      destinationPath,
      context,
    })
  }

  // These two statics let another generator insert an inline schema with
  // `insertNormalizedModel`. Its definition is a type alias.
  static schemaToValueFn = (...args: Parameters<typeof toSwiftCodableType>) => {
    return toSwiftCodableType(...args)
  }

  static createIdentifier = createTypealias

  override toString(): string {
    return `${this.value}`
  }
}

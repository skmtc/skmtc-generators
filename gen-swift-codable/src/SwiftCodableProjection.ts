import type { ContentSettings } from '@skmtc/core/ContentSettings'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { RefParts } from '@skmtc/core/refFns'
import type { GeneratedValue } from '@skmtc/core/GeneratedValue'
import type { SchemaToValueFn } from '@skmtc/core/TypeSystem'
import { createTypealias } from '@skmtc/lang-swift/createIdentifier'
import { SwiftComment } from '@skmtc/lang-swift/SwiftComment'
import type { SwiftDocumented } from '@skmtc/lang-swift/SwiftDefinition'
import { SwiftFileTypes, SwiftOwnType } from '@skmtc/lang-swift/SwiftTypeScope'
import { SwiftCodableBase, toTypeName } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { toSwiftCodableValue } from './SwiftCodable.ts'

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
export class SwiftCodableProjection extends SwiftCodableBase
  implements SwiftDocumented {
  // The comment above the declaration: Swift's definition reads it here.
  comment: SwiftComment
  value: GeneratedValue

  constructor({ context, ref, settings, destinationPath }: ConstructorArgs) {
    super({ context, ref, settings })

    const schema = context.resolveSchemaRefOnce(ref)

    this.comment = new SwiftComment(
      'description' in schema ? schema.description : undefined,
    )

    // An object with properties and a string with an `enum` declare a
    // type in the scope, and the model is that type. Any other schema
    // declares none, and the model is a type alias of its type.
    const own = new SwiftOwnType({
      context,
      destinationPath,
      toTypeName,
      name: settings.identifier.name,
    })

    const type = toSwiftCodableValue({
      schema,
      destinationPath,
      required: true,
      context,
      scope: own,
    })

    this.value = own.value ?? type

    this.declareAs(own.kind)
  }

  // These two statics let another generator insert a schema with no
  // `$ref` with `insertNormalizedModel`: a scalar or an array. Its
  // definition is a type alias. The parser makes each object, union and
  // enum of two values or more a component, so the alias needs a type of
  // its own only for an enum of one value. That type is named after the
  // pointer of the schema.
  static schemaToValueFn: SchemaToValueFn = (
    { schema, destinationPath, required, context },
  ) => {
    return toSwiftCodableValue({
      schema,
      destinationPath,
      required,
      context,
      scope: new SwiftFileTypes({
        context,
        destinationPath,
        toTypeName,
        parts: [schema.stackTrail.toSchemaPointer()],
      }),
    })
  }

  static createIdentifier = createTypealias

  override toString(): string {
    return `${this.value}`
  }
}

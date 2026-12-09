import type { ContentSettings } from '@skmtc/core/ContentSettings'
import type { GenerateContextType } from '@skmtc/core/generate'
import { Maybe, nothing } from '@skmtc/core/Nothing'
import type { RefParts } from '@skmtc/core/refFns'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { createAlias } from '@skmtc/lang-go'
import { toGoJsonDeclaration, toGoJsonType } from './GoJson.ts'
import { GoJsonBase } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'

type ConstructorArgs = {
  context: GenerateContextType
  destinationPath: string
  ref: RefParts
  settings: ContentSettings<EnrichmentSchema>
}

/**
 * One model: a struct for an object with properties, a type with
 * constants for an enum, and a named type or an alias for any other
 * schema.
 *
 * ```go
 * // An order.
 * type Order struct { … }
 *
 * type OrderStatus string
 *
 * type Metadata = map[string]string
 * ```
 */
export class GoJsonProjection extends GoJsonBase {
  value: TypeSystemValue
  // The comment above the declaration: Go's definition reads it here.
  description: string | undefined

  constructor({ context, ref, settings, destinationPath }: ConstructorArgs) {
    super({ context, ref, settings })

    const schema = context.resolveSchemaRefOnce(ref)

    // A reference holds the text that the document gives next to it, and a
    // schema holds a `Maybe`. Go's definition reads a string, or `undefined`
    // for none.
    this.description = (schema.isRef()
      ? Maybe.fromUndefined(schema.description)
      : 'description' in schema
      ? schema.description
      : nothing).valueOr(undefined)

    this.value = toGoJsonDeclaration(settings.identifier.name)({
      schema,
      required: true,
      destinationPath,
      context,
    })
  }

  // These two statics let another generator insert an inline schema with
  // `insertNormalizedModel`. Its definition is an alias.
  static schemaToValueFn = (...args: Parameters<typeof toGoJsonType>) => {
    return toGoJsonType(...args)
  }

  static createIdentifier = createAlias

  override toString(): string {
    return `${this.value}`
  }
}

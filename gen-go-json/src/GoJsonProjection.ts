import type { ContentSettings } from '@skmtc/core/ContentSettings'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { Maybe } from '@skmtc/core/Nothing'
import type { RefParts } from '@skmtc/core/refFns'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { createAlias } from '@skmtc/lang-go'
import { toGoJsonDeclaration, toGoJsonType } from './GoJson.ts'
import { GoJsonBase } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ConstructorArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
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
  description: Maybe<string>

  constructor({ context, ref, settings, destinationPath }: ConstructorArgs) {
    super({ context, ref, settings })

    const schema = context.resolveSchemaRefOnce(ref)

    this.description = schema.description

    this.value = toGoJsonDeclaration(settings.identifier.name)({
      schema,
      required: true,
      destinationPath,
      context,
    })
  }

  // These two statics let another generator insert an inline schema with
  // `insert`. Its definition is an alias.
  static schemaToValueFn = (...args: Parameters<typeof toGoJsonType>) => {
    return toGoJsonType(...args)
  }

  static createIdentifier = createAlias

  override toString(): string {
    return `${this.value}`
  }
}

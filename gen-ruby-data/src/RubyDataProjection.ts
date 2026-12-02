import type { ContentSettings } from '@skmtc/core/dsl'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { RefParts } from '@skmtc/core/refFns'
import { RubyDataBase } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { toRubyDataDeclaredValue } from './RubyData.ts'
import type { RubyDataClass } from './RubyDataClass.ts'
import type { RubyDataEnum } from './RubyDataString.ts'

type ConstructorArgs = {
  context: GenerateContextType
  destinationPath: string
  ref: RefParts
  settings: ContentSettings<EnrichmentSchema>
}

/**
 * One model: a `Data` class for an object with properties, and a module
 * of constants for an enum.
 *
 * ```ruby
 * # An order.
 * Order = Data.define(:id, :status) do … end
 *
 * module OrderStatus
 *   PENDING = "pending"
 * end
 * ```
 */
export class RubyDataProjection extends RubyDataBase {
  value: RubyDataClass | RubyDataEnum
  // The comment above the declaration: Ruby's definition reads it here.
  description: string | undefined

  constructor({ context, ref, settings, destinationPath }: ConstructorArgs) {
    super({ context, ref, settings })

    this.value = toRubyDataDeclaredValue({
      schema: context.resolveSchemaRefOnce(ref),
      destinationPath,
      context,
      name: settings.identifier.name,
    })

    this.description = this.value.description
  }

  override toString(): string {
    return `${this.value}`
  }
}

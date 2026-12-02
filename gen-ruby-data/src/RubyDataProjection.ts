import type { ContentSettings } from '@skmtc/core/ContentSettings'
import type { GenerateContextType } from '@skmtc/core/generate'
import { toGeneratorOnlyKey } from '@skmtc/core/GeneratorKeys'
import type { RefParts } from '@skmtc/core/refFns'
import type { Stringable } from '@skmtc/core/Stringable'
import { RubyDataBase, RubyDataDeclaration } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { RubyDataClass } from './RubyDataClass.ts'
import { RubyDataEnum } from './RubyDataString.ts'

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
  description: Stringable | undefined

  constructor({ context, ref, settings, destinationPath }: ConstructorArgs) {
    super({ context, ref, settings })

    const generatorKey = toGeneratorOnlyKey({ generatorId: RubyDataBase.id })

    const schema = context.resolveSchemaRefOnce(ref)
    const { object, enumeration } = new RubyDataDeclaration(schema)

    // The entry leaves out a model of any other kind, so the last branch
    // is reached only when another generator inserts such a model.
    if (object !== undefined) {
      this.value = new RubyDataClass({
        context,
        generatorKey,
        destinationPath,
        objectSchema: object,
        name: settings.identifier.name,
      })
    } else if (enumeration !== undefined) {
      this.value = new RubyDataEnum({
        context,
        generatorKey,
        stringSchema: enumeration,
      })
    } else {
      throw new Error(
        `${schema.stackTrail.toSchemaPointer()} is of the type '${schema.type}', which has no declaration in Ruby: only an object with properties and a string with an enum have one.`,
      )
    }

    this.description = this.value.description
  }

  override toString(): string {
    return `${this.value}`
  }
}

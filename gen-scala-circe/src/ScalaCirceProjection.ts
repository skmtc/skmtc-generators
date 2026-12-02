import type { ContentSettings } from '@skmtc/core/dsl'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { RefParts } from '@skmtc/core/refFns'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { createType } from '@skmtc/lang-scala/createIdentifier'
import { toScalaCirceDeclaration, toScalaCirceType } from './ScalaCirce.ts'
import { ScalaCirceBase } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'

type ConstructorArgs = {
  context: GenerateContextType
  destinationPath: string
  ref: RefParts
  settings: ContentSettings<EnrichmentSchema>
}

/**
 * One model: a case class for an object with properties, an enum for a
 * string with values, and a type alias for any other schema. A case class
 * and an enum have their circe codecs in their companion.
 *
 * ```scala
 * /** An order. *\/
 * final case class Order( … )
 *
 * enum OrderStatus(val value: String): …
 *
 * type Metadata = Map[String, String]
 * ```
 */
export class ScalaCirceProjection extends ScalaCirceBase {
  value: TypeSystemValue
  // The comment above the declaration: Scala's definition reads it here.
  description: string | undefined

  constructor({ context, ref, settings, destinationPath }: ConstructorArgs) {
    super({ context, ref, settings })

    const schema = context.resolveSchemaRefOnce(ref)

    this.description = 'description' in schema ? schema.description : undefined

    this.value = toScalaCirceDeclaration({
      name: settings.identifier.name,
      kind: ScalaCirceProjection.toIdentifierType(ref, context).type,
    })({
      schema,
      required: true,
      destinationPath,
      context,
    })
  }

  // These two statics let another generator insert an inline schema with
  // `insertNormalizedModel`. Its definition is a type alias.
  static schemaToValueFn = (...args: Parameters<typeof toScalaCirceType>) => {
    return toScalaCirceType(...args)
  }

  static createIdentifier = createType

  override toString(): string {
    return `${this.value}`
  }
}

import type { ContentSettings } from '@skmtc/core/ContentSettings'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { RefParts } from '@skmtc/core/refFns'
import type { Stringable } from '@skmtc/core/Stringable'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { isScalaDocumented } from '@skmtc/lang-scala/ScalaDefinition'
import { ScalaDoc } from '@skmtc/lang-scala/ScalaDoc'
import { toScalaCirceValue } from './ScalaCirce.ts'
import { ScalaCircePlace } from './ScalaCircePlace.ts'
import { FileScope } from './ScalaCirceScope.ts'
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
  // A case class and an enum have the comment of their own, with a line
  // for each field.
  doc: Stringable

  constructor({ context, ref, settings, destinationPath }: ConstructorArgs) {
    super({ context, ref, settings })

    const schema = context.resolveSchemaRefOnce(ref)

    this.value = toScalaCirceValue(
      new ScalaCircePlace({
        // A type alias has no companion: a type that its schema needs is a
        // type of the file.
        scope: new FileScope({ context, destinationPath }),
        name: settings.identifier.name,
        declares: ScalaCirceProjection.toIdentifierType(ref, context).type,
      }),
    )({
      schema,
      required: true,
      destinationPath,
      context,
    })

    this.doc = isScalaDocumented(this.value)
      ? this.value.doc
      : new ScalaDoc({ description: 'description' in schema ? schema.description : undefined })
  }

  override toString(): string {
    return `${this.value}`
  }
}

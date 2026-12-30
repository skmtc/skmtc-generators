import type { ContentSettings } from '@skmtc/core/ContentSettings'
import { toValueDescription } from '@skmtc/core/Documented'
import type { GenerateContextType } from '@skmtc/core/generate'
import { type Maybe, nothing } from '@skmtc/core/Nothing'
import type { RefParts } from '@skmtc/core/refFns'
import type { Stringable } from '@skmtc/core/Stringable'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { toScalaCirceValue } from './ScalaCirce.ts'
import { ScalaCircePlace } from './ScalaCircePlace.ts'
import { FileScope } from './ScalaCirceScope.ts'
import { ScalaCirceBase } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ConstructorArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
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
  // The text of a case class has a line for each field.
  description: Maybe<Stringable>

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

    this.description = toValueDescription(this.value)
      .or('description' in schema ? schema.description : nothing)
  }

  override toString(): string {
    return `${this.value}`
  }
}

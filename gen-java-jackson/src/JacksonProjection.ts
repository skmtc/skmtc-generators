import type { ContentSettings } from '@skmtc/core/dsl'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { RefParts } from '@skmtc/core/refFns'
import type { JavaAnnotations } from '@skmtc/lang-java/JavaAnnotation'
import type { JavaDoc } from '@skmtc/lang-java/JavaDoc'
import { type JacksonDeclaration, toJacksonDeclaredValue } from './Jackson.ts'
import { JacksonBase } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'

type ConstructorArgs = {
  context: GenerateContextType
  destinationPath: string
  ref: RefParts
  settings: ContentSettings<EnrichmentSchema>
}

/**
 * One model: a record for an object with properties, an enum for a
 * string with an enum, and a record with the one component `value` for
 * any other schema.
 *
 * ```java
 * public record Order(…) {}
 *
 * public enum OrderStatus { … }
 *
 * public record Tags(@JsonValue List<String> value) { … }
 * ```
 */
export class JacksonProjection extends JacksonBase {
  value: JacksonDeclaration
  // The doc comment and the annotations above the declaration: Java's
  // definition reads them here.
  javadoc: JavaDoc
  annotations: JavaAnnotations

  constructor({ context, ref, settings, destinationPath }: ConstructorArgs) {
    super({ context, ref, settings })

    this.value = toJacksonDeclaredValue(settings.identifier.name)({
      schema: context.resolveSchemaRefOnce(ref),
      required: true,
      destinationPath,
      context,
    })

    this.javadoc = this.value.javadoc
    this.annotations = this.value.annotations
  }

  override toString(): string {
    return `${this.value}`
  }
}

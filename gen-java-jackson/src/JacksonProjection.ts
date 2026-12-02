import type { ModelProjectionConstructorArgs } from '@skmtc/core/modelTypes'
import { toNestedTypes } from '@skmtc/lang-java/register'
import { type JacksonDeclaration, toJacksonDeclaredValue } from './Jackson.ts'
import { JacksonBase } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'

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
 *
 * The declaration gets the nested types of its file: the inline objects
 * and the inline enums of the model.
 */
export class JacksonProjection extends JacksonBase {
  declaration: JacksonDeclaration

  constructor(
    { context, ref, settings }: ModelProjectionConstructorArgs<
      EnrichmentSchema
    >,
  ) {
    super({ context, ref, settings })

    this.declaration = toJacksonDeclaredValue({
      context,
      destinationPath: settings.exportPath,
      schema: context.resolveSchemaRefOnce(ref),
      name: settings.identifier.name,
      nestedTypes: toNestedTypes(context, settings.exportPath),
    })
  }

  override toString(): string {
    return `${this.declaration}`
  }
}

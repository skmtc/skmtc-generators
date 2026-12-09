import type { ModelProjectionConstructorArgs } from '@skmtc/core/modelTypes'
import { Maybe } from '@skmtc/core/Nothing'
import { toModelKey } from '@skmtc/core/refFns'
import { toJacksonValue } from './Jackson.ts'
import { JacksonBase } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { JacksonDeclarable } from './JacksonDeclarable.ts'
import { JacksonValueRecord } from './JacksonValueRecord.ts'

/**
 * One model: a record for an object with properties, an enum for a
 * string with an enum, a sealed interface for a union whose
 * discriminator picks each member, and a record with the one component
 * `value` for any other schema.
 *
 * ```java
 * public record Order(…) {}
 *
 * public enum OrderStatus { … }
 *
 * public sealed interface Pet permits Cat, Dog, Pet.Unknown { … }
 *
 * public record Tags(@JsonValue List<String> value) { … }
 * ```
 */
export class JacksonProjection extends JacksonBase {
  declaration: JacksonDeclarable | JacksonValueRecord

  constructor(
    { context, ref, settings }: ModelProjectionConstructorArgs<
      EnrichmentSchema
    >,
  ) {
    super({ context, ref, settings })

    const destinationPath = settings.exportPath
    const { name } = settings.identifier
    const schema = context.resolveSchemaRefOnce(ref)

    const value = toJacksonValue({
      context,
      destinationPath,
      schema,
      model: { name, schemaName: toModelKey(ref) },
    })

    // An object, a string and a union render their own declaration. Java
    // has no alias, so any other type is the one component of a record.
    this.declaration = value instanceof JacksonDeclarable
      ? value
      : new JacksonValueRecord({
        context,
        destinationPath,
        name,
        // A reference gives its sibling `description` as a string or `undefined`.
        description: schema.isRef() ? Maybe.fromUndefined(schema.description) : schema.description,
        type: value,
      })
  }

  override toString(): string {
    return `${this.declaration}`
  }
}

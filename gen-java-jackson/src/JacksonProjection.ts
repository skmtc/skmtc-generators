import type { ModelProjectionConstructorArgs } from '@skmtc/core/modelTypes'
import { Maybe } from '@skmtc/core/Nothing'
import { toModelKey } from '@skmtc/core/refFns'
import { toNestedTypes } from '@skmtc/lang-java/register'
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
 *
 * The declaration gets the nested types of its file: the inline objects
 * and the inline enums of the model.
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
    const nestedTypes = toNestedTypes(context, destinationPath)
    const schema = context.resolveSchemaRefOnce(ref)

    const value = toJacksonValue({
      context,
      destinationPath,
      schema,
      // The model of the file adds no name to its inline types: `Item`.
      inlineName: '',
      model: { name, schemaName: toModelKey(ref), nestedTypes },
    })

    // An object, a string and a union render their own declaration. Java
    // has no alias, so any other type is the one component of a record.
    this.declaration = value instanceof JacksonDeclarable
      ? value
      : new JacksonValueRecord({
        context,
        destinationPath,
        name,
        nestedTypes,
        // A reference gives its sibling `description` as a string or `undefined`.
        description: schema.isRef() ? Maybe.fromUndefined(schema.description) : schema.description,
        type: value,
      })
  }

  override toString(): string {
    return `${this.declaration}`
  }
}

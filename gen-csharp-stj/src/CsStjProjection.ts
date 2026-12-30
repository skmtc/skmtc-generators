import type { ContentSettings } from '@skmtc/core/ContentSettings'
import { toValueDescription } from '@skmtc/core/Documented'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { RefParts } from '@skmtc/core/refFns'
import { Maybe, Present } from '@skmtc/core/Nothing'
import type { Stringable } from '@skmtc/core/Stringable'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { CsAttributes } from '@skmtc/lang-csharp/CsAttribute'
import { type CsDeclared, isCsDeclared } from '@skmtc/lang-csharp/CsDefinition'
import { toCsStjType, toCsStjValue } from './CsStj.ts'
import { CsStjBase } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ConstructorArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  ref: RefParts
  settings: ContentSettings<EnrichmentSchema>
}

/**
 * One model: a record for an object with properties, and an enum for a
 * string with an `enum`.
 *
 * ```csharp
 * /// <summary>
 * /// An order.
 * /// </summary>
 * public sealed record Order { … }
 *
 * [JsonConverter(typeof(JsonStringEnumConverter<OrderStatus>))]
 * public enum OrderStatus { … }
 * ```
 */
export class CsStjProjection extends CsStjBase implements CsDeclared {
  value: TypeSystemValue
  // The comment and the attributes above the declaration: C#'s
  // definition reads them here. The value states them.
  description: Maybe<Stringable>
  attributes: CsAttributes

  constructor({ context, ref, settings, destinationPath }: ConstructorArgs) {
    super({ context, ref, settings })

    this.value = toCsStjValue({ declares: new Present(settings.identifier.name) })({
      schema: context.resolveSchemaRefOnce(ref),
      required: true,
      destinationPath,
      context,
    })

    const declared: CsDeclared = isCsDeclared(this.value) ? this.value : {}

    this.description = toValueDescription(this.value)
    this.attributes = Maybe.fromUndefined(declared.attributes)
      .valueOrElse(() => new CsAttributes([]))
  }

  // This static lets a generator that writes types of its own render a
  // schema where a type is written.
  static schemaToValueFn = (...args: Parameters<typeof toCsStjType>) => {
    return toCsStjType(...args)
  }

  override toString(): string {
    return `${this.value}`
  }
}

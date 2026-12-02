import type { ContentSettings } from '@skmtc/core/dsl'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { RefParts } from '@skmtc/core/refFns'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { CsAttributes } from '@skmtc/lang-csharp/CsAttribute'
import { isCsAttributed } from '@skmtc/lang-csharp/CsDefinition'
import { toCsStjDeclaration, toCsStjType } from './CsStj.ts'
import { CsStjBase } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'

type ConstructorArgs = {
  context: GenerateContextType
  destinationPath: string
  ref: RefParts
  settings: ContentSettings<EnrichmentSchema>
}

/**
 * One model: a record for an object with properties, an enum for a
 * string with an `enum`, a class for an array or a dictionary, and an
 * alias for any other schema.
 *
 * ```csharp
 * /// <summary>
 * /// An order.
 * /// </summary>
 * public sealed partial record Order { … }
 *
 * public enum OrderStatus { … }
 *
 * public sealed partial class Tags : List<string>;
 *
 * global using OrderId = string;
 * ```
 */
export class CsStjProjection extends CsStjBase {
  value: TypeSystemValue
  // The comment and the attributes above the declaration: C#'s
  // definition reads them here.
  description: string | undefined
  attributes: CsAttributes

  constructor({ context, ref, settings, destinationPath }: ConstructorArgs) {
    super({ context, ref, settings })

    const schema = context.resolveSchemaRefOnce(ref)

    this.description = 'description' in schema ? schema.description : undefined

    this.value = toCsStjDeclaration(settings.identifier.name)({
      schema,
      required: true,
      destinationPath,
      context,
    })

    this.attributes = isCsAttributed(this.value)
      ? this.value.attributes
      : new CsAttributes([])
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

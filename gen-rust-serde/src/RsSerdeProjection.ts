import type { ContentSettings } from '@skmtc/core/ContentSettings'
import { Maybe } from '@skmtc/core/Nothing'
import type { Stringable } from '@skmtc/core/Stringable'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { RefParts } from '@skmtc/core/refFns'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { createAlias } from '@skmtc/lang-rust/createIdentifier'
import { isRsAttributed, isRsImplemented } from '@skmtc/lang-rust/RsDefinition'
import type { RsListItem } from '@skmtc/lang-rust/RsList'
import type { RsTraitImpl } from '@skmtc/lang-rust/RsTraitImpl'
import { RsSerdeBase } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { toRsSerdeDeclaration, toRsSerdeType } from './RsSerde.ts'

type ConstructorArgs = {
  context: GenerateContextType
  destinationPath: string
  ref: RefParts
  settings: ContentSettings<EnrichmentSchema>
}

/**
 * One model: a struct for an object with properties, an enum for a string
 * with an `enum` and for a union, and an alias for any other schema.
 *
 * ```rust
 * /// An order.
 * #[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
 * pub struct Order { … }
 *
 * #[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
 * pub enum OrderStatus { … }
 *
 * pub type Metadata = HashMap<String, String>;
 * ```
 */
export class RsSerdeProjection extends RsSerdeBase {
  value: TypeSystemValue
  // The comment and the attributes above the declaration: Rust's
  // definition reads them here.
  description: Maybe<string>
  attributes: RsListItem<Stringable>[]
  // The blocks after the declaration: the `Deserialize` of a union with a
  // discriminator.
  implementations: RsListItem<RsTraitImpl>[]

  constructor({ context, ref, settings, destinationPath }: ConstructorArgs) {
    super({ context, ref, settings })

    const schema = context.resolveSchemaRefOnce(ref)

    // A `$ref` holds the description beside it as plain text.
    this.description = schema.isRef()
      ? Maybe.fromUndefined(schema.description)
      : schema.description

    this.value = toRsSerdeDeclaration({
      schema,
      required: true,
      destinationPath,
      context,
    })

    this.attributes = isRsAttributed(this.value) ? this.value.attributes : []
    this.implementations = isRsImplemented(this.value) ? this.value.implementations : []
  }

  // These two statics let another generator insert an inline schema with
  // `insertNormalizedModel`. Its definition is an alias, so an object with
  // properties and a union, which have no type in place, stop the run.
  static schemaToValueFn = (...args: Parameters<typeof toRsSerdeType>) => {
    return toRsSerdeType(...args)
  }

  static createIdentifier = createAlias

  override toString(): string {
    return `${this.value}`
  }
}

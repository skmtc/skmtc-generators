import type { ContentSettings } from '@skmtc/core/ContentSettings'
import type { Maybe } from '@skmtc/core/Nothing'
import type { Stringable } from '@skmtc/core/Stringable'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { RefParts } from '@skmtc/core/refFns'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { createAlias } from '@skmtc/lang-rust/createIdentifier'
import { isRsAttributed, isRsImplemented } from '@skmtc/lang-rust/RsDefinition'
import type { RsTraitImpl } from '@skmtc/lang-rust/RsTraitImpl'
import { RsSerdeBase } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { toRsSerdeDeclaration, toRsSerdeType } from './RsSerde.ts'
import { RsSerdeMod, RsSerdeRootMod } from './RsSerdeMod.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ConstructorArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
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
  attributes: (Stringable | Maybe<Stringable>)[]
  // The blocks after the declaration: the `Deserialize` of a union with a
  // discriminator.
  implementations: RsTraitImpl[]

  constructor({ context, ref, settings, destinationPath }: ConstructorArgs) {
    super({ context, ref, settings })

    const schema = context.resolveSchemaRefOnce(ref)

    this.description = schema.description

    this.value = toRsSerdeDeclaration({
      schema,
      required: true,
      destinationPath,
      context,
    })

    this.attributes = isRsAttributed(this.value) ? this.value.attributes : []
    this.implementations = isRsImplemented(this.value) ? this.value.implementations : []

    // Rust compiles a file only when another file declares it. The model
    // declares its module in the `mod.rs` of its folder, and that folder in
    // the `mod.rs` above it.
    const folder = context.toModelContentSettings({ projection: RsSerdeMod, ref })
    const root = context.toModelContentSettings({ projection: RsSerdeRootMod, ref })

    this.registerInto(folder.exportPath, {
      modules: [{ path: settings.exportPath, names: [settings.identifier.name] }],
    })

    this.registerInto(root.exportPath, {
      modules: [{ path: folder.exportPath, names: [] }],
    })
  }

  // These two statics let another generator insert an inline schema with
  // `insert`. Its definition is an alias, so an object with
  // properties and a union, which have no type in place, stop the run.
  static schemaToValueFn = (...args: Parameters<typeof toRsSerdeType>) => {
    return toRsSerdeType(...args)
  }

  static createIdentifier = createAlias

  override toString(): string {
    return `${this.value}`
  }
}

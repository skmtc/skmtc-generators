import type { GeneratedValue } from '@skmtc/core/dsl'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { StackTrail } from '@skmtc/core/StackTrail'
import { findInlineType } from '@skmtc/lang-rust/findInlineType'
import type { RsIdentifier } from '@skmtc/lang-rust/RsIdentifier'
import { RsSnippet } from '@skmtc/lang-rust/RsSnippet'
import { toInlineName } from './base.ts'
import { RsSerdeOptional } from './RsSerdeOptional.ts'

type RsSerdeInlineArgs = {
  context: GenerateContextType
  generatorKey: GeneratorKey
  destinationPath: string
  /** The place of the inline schema in the document, which gives the type its name. */
  stackTrail: StackTrail
  /** The kind of the declaration: `createStruct` or `createEnum`. */
  createIdentifier: (name: string) => RsIdentifier
  /** The value of the declaration: what follows `pub struct OrderGift `. */
  value: GeneratedValue
  modifiers: Modifiers
}

/**
 * An inline object, enum or union where a type is written: its name, and
 * its declaration beside the definition that uses it, in the same file.
 *
 * ```rust
 * pub struct Order {
 *     pub gift: Option<OrderGift>,
 * }
 *
 * pub struct OrderGift { … }
 * ```
 *
 * Rust has no struct and no enum that a field can declare in place. The
 * name comes from where the schema is in the document, so each walk of
 * one schema gives one declaration. A second schema with the same name in
 * the file stops the run (`findInlineType`).
 */
export class RsSerdeInline extends RsSnippet {
  name: string
  annotation: RsSerdeOptional

  constructor({
    context,
    generatorKey,
    destinationPath,
    stackTrail,
    createIdentifier,
    value,
    modifiers,
  }: RsSerdeInlineArgs) {
    super({ context, generatorKey })

    this.name = toInlineName(stackTrail)
    this.annotation = new RsSerdeOptional({ type: this.name, modifiers })

    findInlineType(context, { name: this.name, stackTrail, destinationPath }) ??
      this.defineAndRegister({
        identifier: createIdentifier(this.name),
        value,
        destinationPath,
      })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

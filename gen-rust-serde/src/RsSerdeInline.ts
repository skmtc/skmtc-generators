import type { GeneratedValue } from '@skmtc/core/GeneratedValue'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { StackTrail } from '@skmtc/core/StackTrail'
import { defineInlineType } from '@skmtc/lang-rust/defineInlineType'
import type { RsIdentifier } from '@skmtc/lang-rust/RsIdentifier'
import { RsSnippet } from '@skmtc/lang-rust/RsSnippet'
import { RsOption } from '@skmtc/lang-rust/RsType'

type RsSerdeInlineArgs = {
  context: GenerateContextType
  generatorKey: GeneratorKey
  destinationPath: string
  /** The place of the inline schema in the document, which gives the type its name. */
  stackTrail: StackTrail
  /** The kind of the declaration: `createStruct`, `createEnum`. */
  createIdentifier: (name: string) => RsIdentifier
  /** What follows the head of the declaration. */
  value: GeneratedValue
  modifiers: Modifiers
}

/**
 * The type of an inline object, enum or union, where it is used.
 *
 * Rust has no struct and no enum that a field can write in place. So the
 * schema gets a declaration in the same file, named from its place in the
 * document (`OrderShipTo`), and this class renders the name.
 */
export class RsSerdeInline extends RsSnippet {
  name: string
  annotation: RsOption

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

    this.name = defineInlineType(context, {
      stackTrail,
      destinationPath,
      createIdentifier,
      value,
    }).identifier.name

    this.annotation = new RsOption({ type: this.name, modifiers })
  }

  override toString(): string {
    return `${this.annotation}`
  }
}

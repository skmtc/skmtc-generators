import type { OasArray } from '@skmtc/core/OasArray'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Maybe } from '@skmtc/core/Nothing'
import { TsSnippet } from '@skmtc/lang-typescript'
import { applyModifiers, applyValueModifiers } from './applyModifiers.ts'
import { ArktypeSyntax } from './ArktypeSyntax.ts'
import { type ArktypeValue, toArktypeValue } from './Arktype.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ArktypeArrayArgs = {
  schema: OasArray
  context: GenerateContextType
  modifiers: Modifiers
  destinationPath: WorkspacePath
  generatorKey: GeneratorKey
}

export class ArktypeArray extends TsSnippet {
  type = 'array' as const
  items: ArktypeValue
  modifiers: Modifiers
  syntax: Maybe<ArktypeSyntax>

  constructor({
    context,
    modifiers,
    destinationPath,
    generatorKey,
    schema
  }: ArktypeArrayArgs) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.modifiers = modifiers

    this.items = toArktypeValue({
      schema: schema.items,
      required: true,
      destinationPath,
      context
    })

    // An array is spellable in string syntax only when its item type is — an
    // object or a ref item forces the tuple form.
    this.syntax = this.items.syntax.map(
      ({ atomic }) => new ArktypeSyntax({ context, text: applyModifiers(`${atomic}[]`, modifiers) })
    )
  }

  override toString(): string {
    return `${this.syntax.valueOrElse(() => applyValueModifiers(`[${this.items}, "[]"]`, this.modifiers))}`
  }
}

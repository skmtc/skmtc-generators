import type { OasUnion } from '@skmtc/core/OasUnion'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import { List } from '@skmtc/core/List'
import { type Maybe, nothing } from '@skmtc/core/Nothing'
import { TsSnippet } from '@skmtc/lang-typescript'
import { applyModifiers, applyValueModifiers } from './applyModifiers.ts'
import { ArktypeSyntax } from './ArktypeSyntax.ts'
import { type ArktypeValue, toArktypeValue } from './Arktype.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ArktypeUnionArgs = {
  schema: OasUnion
  context: GenerateContextType
  modifiers: Modifiers
  destinationPath: WorkspacePath
  generatorKey: GeneratorKey
}

export class ArktypeUnion extends TsSnippet {
  type = 'union' as const
  members: ArktypeValue[]
  /** Kept for the `TypeSystemUnion` contract of core; not rendered. */
  discriminator: Maybe<string>
  modifiers: Modifiers
  syntax: Maybe<ArktypeSyntax>

  constructor({
    context,
    modifiers,
    destinationPath,
    generatorKey,
    schema
  }: ArktypeUnionArgs) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.discriminator = schema.discriminator.map(({ propertyName }) => propertyName)
    this.modifiers = modifiers

    this.members = schema.members.map(member =>
      toArktypeValue({
        schema: member,
        required: true,
        destinationPath,
        context
      })
    )

    // A union is spellable in string syntax only when every member is.
    const syntaxes = this.members.map(({ syntax }) => syntax)
    const spellable = syntaxes.length > 0 && !syntaxes.some(syntax => syntax.isNothing())
    const texts = new List<string>(syntaxes.map(syntax => syntax.map(({ text }) => text)), ' | ')

    this.syntax = spellable
      ? new ArktypeSyntax({ context, text: applyModifiers(`${texts}`, modifiers) })
      : nothing
  }

  override toString(): string {
    // Arktype's union tuple is binary, so members fold left into nested pairs:
    // `[[a, "|", b], "|", c]`. A flat `[a, "|", b, "|", c]` silently drops
    // everything past the first pair.
    const memberValues = this.members.map(member => `${member}`)

    const folded =
      memberValues.length === 0
        ? '"never"'
        : memberValues.reduce((left, right) => `[${left}, "|", ${right}]`)

    return `${this.syntax.valueOrElse(() => applyValueModifiers(folded, this.modifiers))}`
  }
}

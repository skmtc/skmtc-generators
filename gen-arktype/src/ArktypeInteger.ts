import { TsSnippet } from '@skmtc/lang-typescript'
import { applyModifiers } from './applyModifiers.ts'
import { ArktypeSyntax } from './ArktypeSyntax.ts'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasInteger } from '@skmtc/core/OasInteger'
import type { Maybe } from '@skmtc/core/Nothing'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ArktypeIntegerArgs = {
  context: GenerateContextType
  integerSchema: OasInteger
  modifiers: Modifiers
  destinationPath: WorkspacePath
  generatorKey: GeneratorKey
}

export class ArktypeInteger extends TsSnippet {
  type = 'integer' as const
  syntax: Maybe<ArktypeSyntax>
  modifiers: Modifiers

  constructor({ context, integerSchema, generatorKey, modifiers }: ArktypeIntegerArgs) {
    super({ context, generatorKey, stackTrail: integerSchema.stackTrail.clone() })

    this.modifiers = modifiers
    // `integer` is not an arktype keyword — the integrality constraint would be
    // `number.integer`. Plain `number` is what this generator has always
    // emitted; tightening it is a separate change.
    this.syntax = new ArktypeSyntax({ context, text: applyModifiers('number', modifiers) })
  }

  override toString(): string {
    return `${this.syntax}`
  }
}

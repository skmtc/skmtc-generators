import type { OasNumber } from '@skmtc/core/OasNumber'
import { TsSnippet } from '@skmtc/lang-typescript'
import { applyModifiers } from './applyModifiers.ts'
import { ArktypeSyntax } from './ArktypeSyntax.ts'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { Maybe } from '@skmtc/core/Nothing'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ArktypeNumberArgs = {
  /** Originating schema node — for fine-grained attribution. */
  schema: OasNumber
  context: GenerateContextType
  modifiers: Modifiers
  destinationPath: WorkspacePath
  generatorKey: GeneratorKey
}

export class ArktypeNumber extends TsSnippet {
  type = 'number' as const
  syntax: Maybe<ArktypeSyntax>
  modifiers: Modifiers

  constructor({ context, generatorKey, modifiers, schema }: ArktypeNumberArgs) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.modifiers = modifiers
    this.syntax = new ArktypeSyntax({ context, text: applyModifiers('number', modifiers) })
  }

  override toString(): string {
    return `${this.syntax}`
  }
}

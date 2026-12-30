import type { OasBoolean } from '@skmtc/core/OasBoolean'
import { TsSnippet } from '@skmtc/lang-typescript'
import { applyModifiers } from './applyModifiers.ts'
import { ArktypeSyntax } from './ArktypeSyntax.ts'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { Maybe } from '@skmtc/core/Nothing'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ArktypeBooleanArgs = {
  /** Originating schema node — for fine-grained attribution. */
  schema: OasBoolean
  context: GenerateContextType
  modifiers: Modifiers
  destinationPath: WorkspacePath
  generatorKey: GeneratorKey
}

export class ArktypeBoolean extends TsSnippet {
  type = 'boolean' as const
  syntax: Maybe<ArktypeSyntax>
  modifiers: Modifiers

  constructor({ context, generatorKey, modifiers, schema }: ArktypeBooleanArgs) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.modifiers = modifiers
    this.syntax = new ArktypeSyntax({ context, text: applyModifiers('boolean', modifiers) })
  }

  override toString(): string {
    return `${this.syntax}`
  }
}

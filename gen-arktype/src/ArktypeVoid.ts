import { TsSnippet } from '@skmtc/lang-typescript'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { Maybe } from '@skmtc/core/Nothing'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'
import { ArktypeSyntax } from './ArktypeSyntax.ts'

type ArktypeVoidArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  generatorKey: GeneratorKey
}

export class ArktypeVoid extends TsSnippet {
  type = 'void' as const
  // `void` is not an arktype keyword — `type("void")` fails to parse. An absent
  // value is `undefined`.
  syntax: Maybe<ArktypeSyntax>

  constructor({ context, generatorKey }: ArktypeVoidArgs) {
    super({ context, generatorKey })

    this.syntax = new ArktypeSyntax({ context, text: 'undefined' })
  }

  override toString(): string {
    return `${this.syntax}`
  }
}

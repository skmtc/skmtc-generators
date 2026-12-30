import { TsSnippet } from '@skmtc/lang-typescript'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { Maybe } from '@skmtc/core/Nothing'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'
import { ArktypeSyntax } from './ArktypeSyntax.ts'

type ArktypeNullArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  generatorKey: GeneratorKey
}

/**
 * Unreachable from the router: core's schema union has no `null` type, so
 * nullability arrives as `modifiers.nullable` instead. Kept because it is part
 * of the package's public surface.
 */
export class ArktypeNull extends TsSnippet {
  type = 'null' as const
  syntax: Maybe<ArktypeSyntax>

  constructor({ context, generatorKey }: ArktypeNullArgs) {
    super({ context, generatorKey })

    this.syntax = new ArktypeSyntax({ context, text: 'null' })
  }

  override toString(): string {
    return `${this.syntax}`
  }
}

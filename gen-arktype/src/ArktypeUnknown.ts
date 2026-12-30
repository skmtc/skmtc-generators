import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { TsSnippet } from '@skmtc/lang-typescript'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { Maybe } from '@skmtc/core/Nothing'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'
import { ArktypeSyntax } from './ArktypeSyntax.ts'

type ArktypeUnknownArgs = {
  /** The originating schema node, for attribution. */
  schema: OasSchema | OasRef<'schema'>
  context: GenerateContextType
  destinationPath: WorkspacePath
  generatorKey: GeneratorKey
}

export class ArktypeUnknown extends TsSnippet {
  type = 'unknown' as const
  syntax: Maybe<ArktypeSyntax>

  constructor({ context, generatorKey, schema }: ArktypeUnknownArgs) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() })

    this.syntax = new ArktypeSyntax({ context, text: 'unknown' })
  }

  override toString(): string {
    return `${this.syntax}`
  }
}

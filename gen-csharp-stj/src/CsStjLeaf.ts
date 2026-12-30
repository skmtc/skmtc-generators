import type { GenerateContextType } from '@skmtc/core/generate'
import type { Modifiers } from '@skmtc/core/Modifiers'
import { CsSnippet } from '@skmtc/lang-csharp/CsSnippet'
import type { LeafType } from './base.ts'
import { CsStjOptional } from './CsStjOptional.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type CsStjLeafArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  leaf: LeafType
  modifiers: Modifiers
}

/**
 * A type with no type of its own inside it: its short name, with `?`
 * where the value can be absent, and the `using` of its namespace in the
 * file. `Guid?` in a property, with `using System;` above.
 */
export class CsStjLeaf extends CsSnippet {
  type: CsStjOptional

  constructor({ context, destinationPath, leaf, modifiers }: CsStjLeafArgs) {
    super({ context })

    this.type = new CsStjOptional({ type: leaf.name, modifiers })

    this.register({ imports: [leaf.namespace], destinationPath })
  }

  override toString(): string {
    return `${this.type}`
  }
}

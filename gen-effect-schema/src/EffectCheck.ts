import type { GenerateContextType } from '@skmtc/core/generate'
import { SnippetBase } from '@skmtc/core/SnippetBase'
import { LIB } from './lib.ts'

type EffectCheckArgs = {
  context: GenerateContextType
  /** The `Schema.is…` filter, without the prefix. */
  name: string
  /** Numbers render as-is; strings render verbatim (e.g. a `/regex/` literal). */
  value?: number | string
}

/** One `Schema.isX(value)` filter. */
export class EffectCheck extends SnippetBase {
  name: string
  value: number | string | undefined

  constructor({ context, name, value }: EffectCheckArgs) {
    super({ context })

    this.name = name
    this.value = value
  }

  override toString(): string {
    return `${LIB}.${this.name}(${this.value ?? ''})`
  }
}

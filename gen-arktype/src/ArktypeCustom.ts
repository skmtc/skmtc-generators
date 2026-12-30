import type { CustomValue } from '@skmtc/core/CustomValue'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import { type Maybe, nothing } from '@skmtc/core/Nothing'
import type { Stringable } from '@skmtc/core/Stringable'
import { TsSnippet } from '@skmtc/lang-typescript'
import type { ArktypeSyntax } from './ArktypeSyntax.ts'

type ArktypeCustomArgs = {
  context: GenerateContextType
  custom: CustomValue
  generatorKey: GeneratorKey
}

/**
 * Wraps a generator-supplied `CustomValue` so that every value the router
 * returns carries the same fields — a parent reads `syntax` off any child
 * without having to ask what kind of child it is.
 */
export class ArktypeCustom extends TsSnippet {
  type = 'custom' as const
  // Opaque: the value is arbitrary target-language source, so it can only be
  // composed as a value.
  syntax: Maybe<ArktypeSyntax> = nothing
  value: Stringable

  constructor({ context, custom, generatorKey }: ArktypeCustomArgs) {
    super({ context, generatorKey })

    this.value = custom.value
  }

  override toString(): string {
    return `${this.value}`
  }
}

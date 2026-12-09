import type { GenerateContextType } from '@skmtc/core/generate'
import { SnippetBase } from '@skmtc/core/SnippetBase'
import { List } from '@skmtc/core/List'
import type { Maybe } from '@skmtc/core/Nothing'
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

/**
 * The filters a schema carries, rendered as one `.check(a, b)` call, or
 * nothing when there are none. Every constrained leaf (string, number,
 * integer, array) owns one of these.
 */
export class EffectChecks extends List<EffectCheck> {
  /** @param checks The filters. One that the schema does not ask for is `nothing`. */
  constructor(checks: readonly Maybe<EffectCheck>[]) {
    super(checks, ', ')
  }

  override toString(): string {
    return this.isNothing() ? '' : `.check(${super.toString()})`
  }
}

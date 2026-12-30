import type { GenerateContextType } from '@skmtc/core/generate'
import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { List } from '@skmtc/core/List'

type ValibotActionArgs = {
  context: GenerateContextType
  /** The valibot action, without the `v.` prefix. */
  name: string
  /** Numbers render as-is; strings render verbatim (e.g. a `/regex/` literal). */
  value: number | string
}

/** One `v.action(value)` of a pipe. */
export class ValibotAction extends SnippetBase {
  name: string
  value: number | string

  constructor({ context, name, value }: ValibotActionArgs) {
    super({ context })

    this.name = name
    this.value = value
  }

  override toString(): string {
    return `v.${this.name}(${this.value})`
  }
}

type ValibotFormatActionArgs = {
  context: GenerateContextType
  /** The valibot action of the format, without the `v.` prefix. */
  name: string
}

/** One `v.action()` of a pipe: a format, which takes no argument. */
export class ValibotFormatAction extends SnippetBase {
  name: string

  constructor({ context, name }: ValibotFormatActionArgs) {
    super({ context })

    this.name = name
  }

  override toString(): string {
    return `v.${this.name}()`
  }
}

type ValibotPipeArgs = {
  /** The schema the actions check, such as `v.string()`. */
  schema: string
  /** The actions. One that the schema does not ask for is `nothing`. */
  actions: List<ValibotAction | ValibotFormatAction>
}

/**
 * A schema and the actions that check it, rendered as `v.pipe(schema, a, b)`,
 * or the schema alone when there are none.
 */
export class ValibotPipe {
  schema: string
  actions: List<ValibotAction | ValibotFormatAction>

  constructor({ schema, actions }: ValibotPipeArgs) {
    this.schema = schema
    this.actions = actions
  }

  toString(): string {
    return this.actions.isNothing() ? this.schema : `v.pipe(${this.schema}, ${this.actions})`
  }
}

import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'

type ContextArgumentArgs = {
  context: GenerateContextType
  /** The variable that a middleware sets on Hono's context. */
  name: 'supabase' | 'claims'
}

/** `claims: c.get('claims')`: a variable of Hono's context, passed to the service. */
export class ContextArgument extends SnippetBase {
  name: 'supabase' | 'claims'

  constructor({ context, name }: ContextArgumentArgs) {
    super({ context })

    this.name = name
  }

  override toString(): string {
    return `${this.name}: c.get('${this.name}')`
  }
}

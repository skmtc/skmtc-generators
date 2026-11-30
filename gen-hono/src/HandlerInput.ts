import type { GenerateContextType, Stringable } from '@skmtc/core'
import { List, TsSnippet } from '@skmtc/lang-typescript'
import { DEPS_PATH } from './base.ts'

type HandlerInputArgs = {
  context: GenerateContextType
  destinationPath: string
  /** The parts of the request the handler gets, after `context`. */
  properties: Stringable[]
}

/**
 * `{ context: Context<AppEnv>, params: …, body: … }`: the one argument of a
 * handler. `context` is Hono's, for bindings and variables. The other
 * properties are the parts of the request the operation declares, each
 * checked before the handler runs.
 */
export class HandlerInput extends TsSnippet {
  properties: List<Stringable[], ', '>

  constructor({ context, destinationPath, properties }: HandlerInputArgs) {
    super({ context })

    this.properties = new List(properties, { separator: ', ' })

    this.register({
      imports: {
        hono: [{ name: 'Context', type: 'type' }],
        [DEPS_PATH]: [{ name: 'AppEnv', type: 'type' }],
      },
      destinationPath,
    })
  }

  override toString(): string {
    return `{ context: Context<AppEnv>, ${this.properties} }`
  }
}

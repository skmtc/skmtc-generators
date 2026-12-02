import type { GenerateContextType } from '@skmtc/core/generate'
import { List, TsSnippet } from '@skmtc/lang-typescript'
import { DEPS_PATH } from './base.ts'
import type { RouteInputs } from './RouteInputs.ts'
import { StreamProperty } from './StreamProperty.ts'
import { ValidatedProperty } from './ValidatedProperty.ts'

type HandlerInputArgs = {
  context: GenerateContextType
  destinationPath: string
  inputs: RouteInputs
}

/**
 * `{ context: Context<AppEnv>, params: …, body: … }`: the one argument of a
 * handler. `context` is Hono's, for bindings and variables. The other
 * properties are the parts of the request the operation declares, each
 * checked before the handler runs.
 */
export class HandlerInput extends TsSnippet {
  properties: List<(ValidatedProperty | StreamProperty)[], ', '>

  constructor({ context, destinationPath, inputs }: HandlerInputArgs) {
    super({ context })

    this.properties = new List(
      [
        ...inputs.validated.map(({ key, schemaName }) =>
          new ValidatedProperty({ context, destinationPath, key, schemaName })
        ),
        inputs.streamed ? new StreamProperty({ context }) : undefined,
      ],
      { separator: ', ' },
    )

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

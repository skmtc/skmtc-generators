import type {
  OasOperationProjectionConstructorArgs,
  ToOasOperationIdentifierNameArgs,
} from '@skmtc/core/oasOperationTypes'
import { List } from '@skmtc/core/List'
import { nothing } from '@skmtc/core/Nothing'
import type { TsIdentifierType } from '@skmtc/lang-typescript'
import { DEPS_PATH, HonoBase, toInputName, toRunHandlerName } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { RouteInputs } from './RouteInputs.ts'
import { StreamProperty } from './StreamProperty.ts'
import { ValidatedProperty } from './ValidatedProperty.ts'

/**
 * `{ context: Context<AppEnv>, params: …, body: … }`: the one argument of a
 * handler. `context` is Hono's, for bindings and variables. The other
 * properties are the parts of the request the operation declares, each
 * checked before the handler runs.
 */
export class HandlerInput extends HonoBase {
  properties: List<ValidatedProperty | StreamProperty>

  constructor(
    { context, operation, settings }: OasOperationProjectionConstructorArgs<EnrichmentSchema>,
  ) {
    super({ context, operation, settings })

    const destinationPath = settings.exportPath
    const handlerName = toRunHandlerName({ operation, counter: settings.counter })
    const inputs = new RouteInputs({ context, operation, handlerName, destinationPath })

    this.properties = new List(
      [
        ...inputs.validated.map(({ key, schemaName }) =>
          new ValidatedProperty({ context, destinationPath, key, schemaName })
        ),
        inputs.streamed ? new StreamProperty({ context }) : nothing,
      ],
    )

    this.register({
      imports: {
        hono: [{ name: 'Context', type: 'type' }],
        [DEPS_PATH]: [{ name: 'AppEnv', type: 'type' }],
      },
    })
  }

  static override toIdentifierName(
    { operation }: ToOasOperationIdentifierNameArgs<EnrichmentSchema>,
  ): string {
    return toInputName(operation)
  }

  static override toIdentifierType(): TsIdentifierType {
    return { type: 'type' }
  }

  override toString(): string {
    return `{ context: Context<AppEnv>, ${this.properties} }`
  }
}

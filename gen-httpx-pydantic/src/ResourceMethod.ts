import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/oasOperationTypes'
import { toPyOasOperationProjectionBase } from '@skmtc/lang-python'
import denoJson from '../deno.json' with { type: 'json' }
import { ASYNC, SYNC, toMethodName } from './base.ts'
import { ClientMethod } from './ClientMethod.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { AsyncResource, Resource } from './Resource.ts'

const ResourceMethodBase = toPyOasOperationProjectionBase<EnrichmentSchema>({
  id: denoJson.name,
  toIdentifierName: ({ operation, variant }) => toMethodName(operation, variant),
  toIdentifierType: () => ({ type: SYNC.functionType }),
  toIndex: () => Resource,
})

/** The blocking method of an operation: a member of its resource class. */
export class ResourceMethod extends ResourceMethodBase {
  value: ClientMethod

  constructor(args: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super(args)

    this.value = new ClientMethod({
      context: args.context,
      operation: args.operation,
      destinationPath: this.settings.exportPath,
      flavor: SYNC,
    })
  }

  override toString(): string {
    return `${this.value}`
  }
}

const AsyncResourceMethodBase = toPyOasOperationProjectionBase<
  EnrichmentSchema
>({
  id: denoJson.name,
  toIdentifierName: ({ operation, variant }) => toMethodName(operation, variant),
  toIdentifierType: () => ({ type: ASYNC.functionType }),
  toIndex: () => AsyncResource,
})

/** The `async def` method of an operation: a member of its async resource class. */
export class AsyncResourceMethod extends AsyncResourceMethodBase {
  value: ClientMethod

  constructor(args: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super(args)

    this.value = new ClientMethod({
      context: args.context,
      operation: args.operation,
      destinationPath: this.settings.exportPath,
      flavor: ASYNC,
    })
  }

  override toString(): string {
    return `${this.value}`
  }
}

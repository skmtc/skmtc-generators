import type { OasOperationProjectionConstructorArgs } from '@skmtc/core'
import { KtFunctionValue, toKtOasOperationProjectionBase } from '@skmtc/lang-kotlin'
import { toEnrichmentSchema, type EnrichmentSchema } from './enrichments.ts'
import { isSpringMethod } from './lib.ts'
import { OperationInputs } from './OperationInputs.ts'
import { toDescription, toMethodName, toReturnType } from './operationParts.ts'
import { ServiceParameter } from './ServiceParameter.ts'
import { SpringServiceInterface } from './SpringServiceInterface.ts'
import denoJson from '../deno.json' with { type: 'json' }

const SpringServiceMethodBase = toKtOasOperationProjectionBase<EnrichmentSchema>({
  id: denoJson.name,
  toIdentifierName: ({ operation, enrichments }) => toMethodName(operation, enrichments),
  toIdentifierType: () => ({ type: 'fun' }),
  toIndex: () => SpringServiceInterface,
  toEnrichmentSchema,
  isSupported: ({ operation }) => isSpringMethod(operation.method)
})

/**
 * One abstract `fun` on the `<Tag>Service` interface: the operation's
 * inputs as plain parameters, optional ones defaulting to `null`, and its
 * success body as the return type. KDoc from the summary.
 */
export class SpringServiceMethod extends SpringServiceMethodBase {
  description: string | undefined
  signature: KtFunctionValue

  constructor(args: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super(args)

    const { context, operation } = this
    const destinationPath = this.settings.exportPath

    this.description = toDescription(operation)
    this.signature = new KtFunctionValue({
      parameters: new OperationInputs(operation).items.map(input => {
        return new ServiceParameter({ context, destinationPath, input })
      }),
      returnType: toReturnType({ context, operation, destinationPath })
    })
  }

  override toString(): string {
    return `${this.signature}`
  }
}

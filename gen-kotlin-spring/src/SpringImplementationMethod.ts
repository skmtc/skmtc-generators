import type { OasOperationProjectionConstructorArgs } from '@skmtc/core'
import { KtFunctionValue, toKtOasOperationProjectionBase } from '@skmtc/lang-kotlin'
import { toEnrichmentSchema, type EnrichmentSchema } from './enrichments.ts'
import { HTTP_PACKAGE, isSpringMethod, WEB_SERVER_PACKAGE } from './lib.ts'
import { InputParameter } from './InputParameter.ts'
import { OperationInputs } from './OperationInputs.ts'
import { toMethodName, toReturnType } from './operationParts.ts'
import { SpringServiceImplementationClass } from './SpringServiceImplementation.ts'
import denoJson from '../deno.json' with { type: 'json' }

const SpringImplementationMethodBase = toKtOasOperationProjectionBase<EnrichmentSchema>({
  id: denoJson.name,
  toIdentifierName: ({ operation, enrichments }) => toMethodName(operation, enrichments),
  toIdentifierType: () => ({ type: 'override-fun' }),
  toIndex: () => SpringServiceImplementationClass,
  toEnrichmentSchema,
  isSupported: ({ operation }) => isSpringMethod(operation.method)
})

/**
 * One `override fun` on the `Default<Tag>Service` scaffold. It repeats
 * neither the default values nor the binding annotations, and answers 501.
 */
export class SpringImplementationMethod extends SpringImplementationMethodBase {
  signature: KtFunctionValue

  constructor(args: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super(args)

    const { context, operation } = this
    const destinationPath = this.settings.exportPath
    const name = this.settings.identifier.name

    this.signature = new KtFunctionValue({
      parameters: new OperationInputs(operation).items.map(input => {
        return new InputParameter({ context, destinationPath, input })
      }),
      returnType: toReturnType({ context, operation, destinationPath }),
      body: `throw ResponseStatusException(HttpStatus.NOT_IMPLEMENTED, "${name} is not implemented")`
    })

    this.register({
      imports: {
        [HTTP_PACKAGE]: ['HttpStatus'],
        [WEB_SERVER_PACKAGE]: ['ResponseStatusException']
      }
    })
  }

  override toString(): string {
    return `${this.signature}`
  }
}

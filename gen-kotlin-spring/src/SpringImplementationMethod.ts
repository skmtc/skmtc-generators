import { nothing, Present } from '@skmtc/core/Nothing'
import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/oasOperationTypes'
import { KtFunctionValue } from '@skmtc/lang-kotlin'
import type { EnrichmentSchema } from './enrichments.ts'
import { HTTP_PACKAGE, WEB_SERVER_PACKAGE } from './lib.ts'
import { InputParameter } from './InputParameter.ts'
import { SpringImplementationMethodBase } from './methodBase.ts'
import { OperationInputs } from './OperationInputs.ts'
import { toReturnType } from './operationParts.ts'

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
        return new InputParameter({ context, destinationPath, input, defaultValue: nothing })
      }),
      returnType: toReturnType({ context, operation, destinationPath }),
      body: new Present(
        `throw ResponseStatusException(HttpStatus.NOT_IMPLEMENTED, "${name} is not implemented")`
      )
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

import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/oasOperationTypes'
import { type Maybe, nothing } from '@skmtc/core/Nothing'
import { KtFunctionValue } from '@skmtc/lang-kotlin'
import type { EnrichmentSchema } from './enrichments.ts'
import { SpringServiceMethodBase } from './methodBase.ts'
import { OperationInputs } from './OperationInputs.ts'
import { toDescription, toReturnType } from './operationParts.ts'
import { ServiceParameter } from './ServiceParameter.ts'

/**
 * One abstract `fun` on the `<Tag>Service` interface: the operation's
 * inputs as plain parameters, optional ones defaulting to `null`, and its
 * success body as the return type. KDoc from the summary.
 */
export class SpringServiceMethod extends SpringServiceMethodBase {
  description: Maybe<string>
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
      returnType: toReturnType({ context, operation, destinationPath }),
      body: nothing
    })
  }

  override toString(): string {
    return `${this.signature}`
  }
}

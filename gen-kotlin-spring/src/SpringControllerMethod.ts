import { Present } from '@skmtc/core/Nothing'
import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/oasOperationTypes'
import { type KtAnnotation, KtFunctionValue } from '@skmtc/lang-kotlin'
import type { EnrichmentSchema } from './enrichments.ts'
import { isSpringMethod } from './lib.ts'
import { ControllerParameter } from './ControllerParameter.ts'
import { SpringControllerMethodBase } from './methodBase.ts'
import { OperationInputs } from './OperationInputs.ts'
import { toMappingAnnotation, toResponseStatus, toReturnType } from './operationParts.ts'

/**
 * One delegating `fun` on the `<Tag>Controller`: the mapping annotation, the
 * parameter bindings, a `@ResponseStatus` for a non-200 success, and an
 * expression body that calls the service method of the same name.
 */
export class SpringControllerMethod extends SpringControllerMethodBase {
  annotations: KtAnnotation[]
  signature: KtFunctionValue

  constructor(args: OasOperationProjectionConstructorArgs<EnrichmentSchema>) {
    super(args)

    const { context, operation } = this
    const destinationPath = this.settings.exportPath
    const method = operation.method

    if (!isSpringMethod(method)) {
      throw new Error(`gen-kotlin-spring: Spring has no request mapping for '${method}' (${operation.path})`)
    }

    const inputs = new OperationInputs(operation)
    const parameters = inputs.items.map(input => {
      return new ControllerParameter({ context, destinationPath, input })
    })
    const status = toResponseStatus({ context, destinationPath, operation })

    this.annotations = [
      toMappingAnnotation({ context, destinationPath, method, path: operation.path }),
      ...status.map(annotation => [annotation]).valueOr([])
    ]

    const names = inputs.items.map(input => input.name)

    this.signature = new KtFunctionValue({
      parameters,
      returnType: toReturnType({ context, operation, destinationPath }),
      body: new Present(`service.${this.settings.identifier.name}(${names.join(', ')})`)
    })
  }

  override toString(): string {
    return `${this.signature}`
  }
}

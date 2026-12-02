import type { OasOperationProjectionConstructorArgs } from '@skmtc/core/oasOperationTypes'
import { KtAnnotation, KtFunctionValue } from '@skmtc/lang-kotlin'
import type { EnrichmentSchema } from './enrichments.ts'
import { HTTP_PACKAGE, isSpringMethod, WEB_BIND_ANNOTATION_PACKAGE } from './lib.ts'
import { ControllerParameter } from './ControllerParameter.ts'
import { SpringControllerMethodBase } from './methodBase.ts'
import { OperationInputs } from './OperationInputs.ts'
import { toMappingAnnotation, toResponseStatusName, toReturnType } from './operationParts.ts'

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
    const statusName = toResponseStatusName(operation.toSuccessResponseCode())

    this.annotations = [toMappingAnnotation({ context, destinationPath, method, path: operation.path })]

    if (statusName) {
      this.annotations.push(
        new KtAnnotation({
          context,
          destinationPath,
          name: 'ResponseStatus',
          packageName: WEB_BIND_ANNOTATION_PACKAGE,
          args: [`HttpStatus.${statusName}`]
        })
      )

      this.register({ imports: { [HTTP_PACKAGE]: ['HttpStatus'] } })
    }

    const names = inputs.items.map(input => input.name)

    this.signature = new KtFunctionValue({
      parameters,
      returnType: toReturnType({ context, operation, destinationPath }),
      body: `service.${this.settings.identifier.name}(${names.join(', ')})`
    })
  }

  override toString(): string {
    return `${this.signature}`
  }
}

import type { OasOperationProjectionConstructorArgs } from '@skmtc/core'
import { KtAnnotation, KtFunctionValue, toKtOasOperationProjectionBase } from '@skmtc/lang-kotlin'
import { toApiExportPath, toApiTag } from './apiFile.ts'
import { toEnrichmentSchema, type EnrichmentSchema } from './enrichments.ts'
import { HTTP_PACKAGE, isSpringMethod, WEB_BIND_ANNOTATION_PACKAGE } from './lib.ts'
import {
  toMappingAnnotation,
  toMethodName,
  toOperationParameters,
  toResponseStatusName,
  toReturnType
} from './operationParts.ts'
import { SpringControllerClass } from './SpringControllerClass.ts'
import denoJson from '../deno.json' with { type: 'json' }

const SpringControllerMethodBase = toKtOasOperationProjectionBase<EnrichmentSchema>({
  id: denoJson.name,
  toIdentifierName: ({ operation, enrichments }) => toMethodName(operation, enrichments),
  toIdentifierType: () => ({ type: 'fun' }),
  toExportPath: ({ operation, enrichments }) =>
    toApiExportPath(toApiTag(operation.tags), enrichments.generator.basePackage),
  toIndex: () => SpringControllerClass,
  toEnrichmentSchema,
  isSupported: ({ operation }) => isSpringMethod(operation.method)
})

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

    const parameters = toOperationParameters({ context, operation, destinationPath, withBindings: true })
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

    const names = parameters.map(parameter => parameter.name)

    this.signature = new KtFunctionValue({
      parameters: parameters.map(({ name, type, binding }) => ({
        name,
        type,
        annotations: binding ? [binding] : undefined
      })),
      returnType: toReturnType({ context, operation, destinationPath }),
      body: `service.${this.settings.identifier.name}(${names.join(', ')})`
    })
  }

  override toString(): string {
    return `${this.signature}`
  }
}

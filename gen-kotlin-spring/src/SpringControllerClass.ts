import type { OasOperationIndexConstructorArgs } from '@skmtc/core'
import { KtAnnotation, KtParameterList, toKtOasOperationIndexBase } from '@skmtc/lang-kotlin'
import { toApiExportPath, toApiTag, toControllerName, toServiceName } from './apiFile.ts'
import { toEnrichmentSchema, type EnrichmentSchema } from './enrichments.ts'
import { isSpringMethod, WEB_BIND_ANNOTATION_PACKAGE } from './lib.ts'
import denoJson from '../deno.json' with { type: 'json' }

const SpringControllerClassBase = toKtOasOperationIndexBase<EnrichmentSchema>({
  id: denoJson.name,
  toIdentifierName: ({ operation }) => toControllerName(toApiTag(operation.tags)),
  toIdentifierType: () => ({ type: 'class' }),
  toExportPath: ({ operation, enrichments }) =>
    toApiExportPath(toApiTag(operation.tags), enrichments.generator.basePackage),
  toEnrichmentSchema,
  isSupported: ({ operation }) => isSpringMethod(operation.method)
})

/**
 * One `@RestController class <Tag>Controller` — ALL the web plumbing,
 * complete delegating bodies. Class-level annotations ride `KtAnnotated`;
 * the injected-service primary constructor and the braced body render here.
 *
 * An Index: each operation of the tag inserts its delegating `fun`.
 */
export class SpringControllerClass extends SpringControllerClassBase {
  annotations: KtAnnotation[]
  constructorParameters: KtParameterList

  constructor(args: OasOperationIndexConstructorArgs<EnrichmentSchema>) {
    super(args)

    const destinationPath = this.settings.exportPath
    const { routePrefix } = this.settings.enrichments.generator

    this.annotations = [
      new KtAnnotation({
        context: this.context,
        destinationPath,
        name: 'RestController',
        packageName: WEB_BIND_ANNOTATION_PACKAGE
      })
    ]

    // Spring joins a class-level mapping to each method's, so the prefix
    // is stated once per controller and every method's mapping stays exactly
    // the path the document declares.
    if (routePrefix) {
      this.annotations.push(
        new KtAnnotation({
          context: this.context,
          destinationPath,
          name: 'RequestMapping',
          packageName: WEB_BIND_ANNOTATION_PACKAGE,
          args: [`"${routePrefix}"`]
        })
      )
    }

    this.constructorParameters = new KtParameterList([
      { name: 'service', type: toServiceName(toApiTag(this.operation.tags)), visibility: 'private' }
    ])
  }

  override toString(): string {
    return `${this.constructorParameters} {\n${this.definitions.join('\n\n')}\n}`
  }
}

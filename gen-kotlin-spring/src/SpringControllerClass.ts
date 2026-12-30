import { toGeneratorEnrichment } from '@skmtc/core/readEnrichments'
import { nothing, Present } from '@skmtc/core/Nothing'
import type { IndexConstructorArgs } from '@skmtc/core/toIndexBase'
import { KtAnnotation, KtParameterList } from '@skmtc/lang-kotlin'
import { SpringControllerClassBase, type TagParams } from './base.ts'
import { generatorConfigSchema } from './enrichments.ts'
import denoJson from '../deno.json' with { type: 'json' }
import { WEB_BIND_ANNOTATION_PACKAGE } from './lib.ts'
import { SpringServiceInterface } from './SpringServiceInterface.ts'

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

  constructor(args: IndexConstructorArgs<TagParams>) {
    super(args)

    const destinationPath = this.settings.exportPath
    // An Index has no subject, so it reads the settings of the generator itself.
    const { routePrefix } = toGeneratorEnrichment(this.context, denoJson.name, generatorConfigSchema)

    // Spring joins a class-level mapping to each method's, so the prefix
    // is stated once per controller and every method's mapping stays exactly
    // the path the document declares.
    const requestMapping = routePrefix.map(prefix =>
      new KtAnnotation({
        context: this.context,
        destinationPath,
        name: 'RequestMapping',
        target: nothing,
        packageName: new Present(WEB_BIND_ANNOTATION_PACKAGE),
        args: [`"${prefix}"`]
      })
    )

    this.annotations = [
      new KtAnnotation({
        context: this.context,
        destinationPath,
        name: 'RestController',
        target: nothing,
        packageName: new Present(WEB_BIND_ANNOTATION_PACKAGE)
      }),
      ...requestMapping.map(annotation => [annotation]).valueOr([])
    ]

    const service = this.context.insert({ projection: SpringServiceInterface, params: args.params })

    this.constructorParameters = new KtParameterList([
      { name: 'service', type: service.toName(), defaultValue: nothing, visibility: new Present('private') }
    ])
  }

  override toString(): string {
    return `${this.constructorParameters} {\n${this.definitions.join('\n\n')}\n}`
  }
}

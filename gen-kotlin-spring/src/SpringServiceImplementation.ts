import type { OasOperationIndexConstructorArgs } from '@skmtc/core'
import { KtAnnotation, toKtOasOperationIndexBase } from '@skmtc/lang-kotlin'
import {
  toApiTag,
  toServiceImplementationExportPath,
  toServiceImplementationName,
  toServiceName
} from './apiFile.ts'
import { toEnrichmentSchema, type EnrichmentSchema } from './enrichments.ts'
import { isSpringMethod, STEREOTYPE_PACKAGE } from './lib.ts'
import denoJson from '../deno.json' with { type: 'json' }

const SpringServiceImplementationBase = toKtOasOperationIndexBase<EnrichmentSchema>({
  id: denoJson.name,
  toIdentifierName: ({ operation }) => toServiceImplementationName(toApiTag(operation.tags)),
  toIdentifierType: () => ({ type: 'class' }),
  toExportPath: ({ operation, enrichments }) =>
    toServiceImplementationExportPath(toApiTag(operation.tags), enrichments.generator.basePackage),
  toEnrichmentSchema,
  isSupported: ({ operation }) => isSpringMethod(operation.method)
})

/**
 * One `@Service class Default<Tag>Service` — a starting point for the
 * hand-written half, generated so that a large document's signatures do not
 * have to be typed out by hand.
 *
 * Every method answers `501 NOT_IMPLEMENTED` through the generated
 * `ApiErrorHandler`, so the application starts and every endpoint responds
 * before any logic exists. It is a SCAFFOLD: run `skmtc eject` on the file
 * before writing logic into it, which renames it, records it in
 * `settings.ejected` and stops generators writing it.
 *
 * An Index: each operation of the tag inserts its `override fun`.
 */
export class SpringServiceImplementationClass extends SpringServiceImplementationBase {
  annotations: KtAnnotation[]
  description: string
  serviceName: string

  constructor(args: OasOperationIndexConstructorArgs<EnrichmentSchema>) {
    super(args)

    this.serviceName = toServiceName(toApiTag(args.operation.tags))
    this.description =
      `Scaffolded implementation of ${this.serviceName} — every method answers 501. ` +
      'Run `skmtc eject` on this file before replacing a body with real logic.'

    this.annotations = [
      new KtAnnotation({
        context: this.context,
        destinationPath: this.settings.exportPath,
        name: 'Service',
        packageName: STEREOTYPE_PACKAGE
      })
    ]
  }

  override toString(): string {
    return ` : ${this.serviceName} {\n${this.definitions.join('\n\n')}\n}`
  }
}

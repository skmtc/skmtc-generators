import { toKtOasOperationIndexBase } from '@skmtc/lang-kotlin'
import { toApiExportPath, toApiTag, toServiceName } from './apiFile.ts'
import { toEnrichmentSchema, type EnrichmentSchema } from './enrichments.ts'
import { isSpringMethod } from './lib.ts'
import denoJson from '../deno.json' with { type: 'json' }

const SpringServiceInterfaceBase = toKtOasOperationIndexBase<EnrichmentSchema>({
  id: denoJson.name,
  toIdentifierName: ({ operation }) => toServiceName(toApiTag(operation.tags)),
  toIdentifierType: () => ({ type: 'interface' }),
  toExportPath: ({ operation, enrichments }) =>
    toApiExportPath(toApiTag(operation.tags), enrichments.generator.basePackage),
  toEnrichmentSchema,
  isSupported: ({ operation }) => isSpringMethod(operation.method)
})

/**
 * One `<Tag>Service` interface — the seam the consumer implements as a
 * Spring bean. Abstract signatures only, no annotations, no Spring imports.
 *
 * An Index: each operation of the tag inserts its `fun` into it, and the
 * engine creates the interface on the first one.
 */
export class SpringServiceInterface extends SpringServiceInterfaceBase {
  override toString(): string {
    return ` {\n${this.definitions.join('\n\n')}\n}`
  }
}

import { toGeneratorEnrichment } from '@skmtc/core/readEnrichments'
import { toOasOperationEntry } from '@skmtc/core/toOasOperationEntry'
import { kotlinJacksonProjections } from '@skmtc/gen-kotlin-jackson'
import { ensureApiErrorSupport } from './apiErrorSupport.ts'
import { isSpringMethod } from './lib.ts'
import { toApiTag, toServiceImplementationName } from './base.ts'
import { assertImplementationNameFree } from './serviceNames.ts'
import { SpringServiceMethod } from './SpringServiceMethod.ts'
import { SpringControllerMethod } from './SpringControllerMethod.ts'
import { SpringImplementationMethod } from './SpringImplementationMethod.ts'
import { generatorConfigSchema, toEnrichmentSchema, type EnrichmentSchema } from './enrichments.ts'
import denoJson from '../deno.json' with { type: 'json' }

/**
 * The gen-kotlin-spring operation entry. Per tag, ONE generated file holding
 * TWO declarations: `interface <Tag>Service` (DTO-typed, zero Spring
 * imports) and `@RestController class <Tag>Controller` (all web plumbing,
 * complete expression-bodied delegation into the injected service). The
 * consumer implements the interface as a Spring bean
 * (`@Service class DefaultUsersService : UsersService`) — pure business
 * logic, no web layer; Spring DI checks the wiring at startup.
 *
 * Untagged operations land in `DefaultApi`; a multi-tag operation joins its
 * FIRST tag only. Non-200 success codes render `@ResponseStatus`.
 *
 * With the `emitServiceImplementations` enrichment on, a
 * `Default<Tag>Service.generated.kt` scaffold is written beside each tag
 * file — every method throwing 501 — as a starting point for the
 * hand-written half. Copy it out before writing logic into it.
 *
 * Config (`basePackage`) is read from the `generator` enrichment scope
 * (`skmtc.config.json#settings.enrichments[id]._generator`), not constructor options — so
 * the generator runs CLI-only and carries no module state.
 */
export default toOasOperationEntry<EnrichmentSchema>({
  id: denoJson.name,
  toEnrichmentSchema,
  // Each method finds its file through its Index, so the plan knows which
  // operations hold each tag file and releases it after the last one. The
  // ApiError file is registered directly and stays to the end. The types of
  // an operation come from gen-kotlin-jackson's router.
  projections: [
    SpringServiceMethod,
    SpringControllerMethod,
    SpringImplementationMethod,
    ...kotlinJacksonProjections
  ],
  isSupported({ operation }) {
    return isSpringMethod(operation.method)
  },
  transform({ context, operation }) {
    const config = toGeneratorEnrichment(context, denoJson.name, generatorConfigSchema)

    // Once per run (the error channel), deduplicated by the cache.
    ensureApiErrorSupport(context, config.basePackage)

    // Each method names the Index it belongs in. The engine creates the
    // tag's interface, controller and scaffold on the first operation of
    // the tag and reuses them for the rest.
    context.insertOperation({ projection: SpringServiceMethod, operation })
    context.insertOperation({ projection: SpringControllerMethod, operation })

    if (config.emitServiceImplementations) {
      const tag = toApiTag(operation.tags)

      // Checked before the scaffold's first import registers: a registration
      // alone emits the file, so a later throw would leave an import-only
      // shell behind.
      assertImplementationNameFree({
        context,
        implementationName: toServiceImplementationName(tag),
        tag
      })

      context.insertOperation({ projection: SpringImplementationMethod, operation })
    }
  }
})

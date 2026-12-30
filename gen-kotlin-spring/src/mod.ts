import { toGeneratorEnrichment } from '@skmtc/core/readEnrichments'
import { toOasOperationEntry } from '@skmtc/core/toOasOperationEntry'
import { kotlinJacksonProjections } from '@skmtc/gen-kotlin-jackson'
import { ApiErrorHandlerValue } from './ApiErrorHandlerValue.ts'
import { ApiErrorValue } from './ApiErrorValue.ts'
import { isSpringMethod } from './lib.ts'
import { toApiTag, toServiceImplementationName, toTagBase } from './base.ts'
import { assertImplementationNameFree } from './serviceNames.ts'
import { SpringControllerClass } from './SpringControllerClass.ts'
import { SpringServiceImplementationClass } from './SpringServiceImplementation.ts'
import { SpringServiceInterface } from './SpringServiceInterface.ts'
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
  // A method has no file of its own: the entry inserts it into an Index.
  // The file plan does not know the files of the Indexes or the ApiError
  // file, so they stay to the end. The types of an operation come from
  // gen-kotlin-jackson's router.
  projections: [
    SpringServiceMethod,
    SpringControllerMethod,
    SpringImplementationMethod,
    ...kotlinJacksonProjections
  ],
  // Only `main`: Spring takes one handler for a route, so an operation has
  // one method in its controller. The run reports another variant as
  // `notSupported`.
  isSupported({ operation, variant }) {
    return variant === 'main' && isSpringMethod(operation.method)
  },
  transform({ context, operation }) {
    const config = toGeneratorEnrichment(context, denoJson.name, generatorConfigSchema)

    const { basePackage } = config
    const tag = toApiTag(operation.tags)
    const params = { tag: toTagBase(tag), basePackage }

    // The error channel: two classes with no subject, one of each for the run.
    context.insert({ projection: ApiErrorValue, params: { basePackage } })
    context.insert({ projection: ApiErrorHandlerValue, params: { basePackage } })

    // The interface, the controller and the scaffold of a tag are Indexes.
    // The first operation of the tag makes each, and each operation
    // inserts its method.
    context
      .insert({ projection: SpringServiceInterface, params })
      .toValue()
      .insert({ projection: SpringServiceMethod, operation })

    context
      .insert({ projection: SpringControllerClass, params })
      .toValue()
      .insert({ projection: SpringControllerMethod, operation })

    if (config.emitServiceImplementations.valueOr(false)) {
      // Checked before the scaffold's first import registers: a registration
      // alone emits the file, so a later throw would leave an import-only
      // shell behind.
      assertImplementationNameFree({
        context,
        implementationName: toServiceImplementationName(tag),
        tag
      })

      context
        .insert({ projection: SpringServiceImplementationClass, params })
        .toValue()
        .insert({ projection: SpringImplementationMethod, operation })
    }
  }
})

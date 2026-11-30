/**
 * Identity: every name and every export path of the generator, and the bases
 * of its three Indexes. No other file builds a name or a path.
 *
 * The bases of the three methods are in `methodBase.ts`. A method's base
 * names its Index class, and an Index class extends a base from this file,
 * so one file for all six would import itself.
 */
import { capitalize, camelCase, decapitalize } from '@skmtc/core'
import type { OasOperation } from '@skmtc/core'
import { toExportPathInPackage } from '@skmtc/gen-kotlin-jackson'
import { sanitizePropertyName, toKtOasOperationIndexBase } from '@skmtc/lang-kotlin'
import { toEnrichmentSchema, type EnrichmentSchema } from './enrichments.ts'
import denoJson from '../deno.json' with { type: 'json' }

/**
 * A wire parameter name as a Kotlin one: `Api-Version` → `apiVersion`.
 *
 * `camelCase` joins the segments but leaves the first one's case alone, which
 * only shows on names that start capitalised — headers, mostly, since paths
 * and query strings are lowercase by convention.
 */
export const toParameterName = (name: string): string => {
  return sanitizePropertyName(decapitalize(camelCase(name)))
}

/**
 * The tag an operation groups under: the FIRST tag, or `'Default'`
 * when untagged (a multi-tag operation joins its first tag only).
 */
export const toApiTag = (tags: string[] | undefined): string => {
  return tags?.[0] ?? 'Default'
}

/** PascalCase base from a tag: `credit notes` → `CreditNotes`. */
export const toTagBase = (tag: string): string => {
  return capitalize(camelCase(tag))
}

/** The service-seam interface name: `users` → `UsersService`. */
export const toServiceName = (tag: string): string => {
  return `${toTagBase(tag)}Service`
}

/**
 * The generated implementation's class name: `users` → `DefaultUsersService`.
 * The `Default` prefix is Spring's own convention for the standard
 * implementation of an interface, and unlike an `Impl` suffix it still reads
 * correctly once the consumer has replaced the bodies with real logic.
 */
export const toServiceImplementationName = (tag: string): string => {
  return `Default${toTagBase(tag)}Service`
}

/** The controller class name: `users` → `UsersController`. */
export const toControllerName = (tag: string): string => {
  return `${toTagBase(tag)}Controller`
}

/**
 * The tag file's export path — ONE file per tag holding both the
 * service interface and the controller (the note-25 amendment: a
 * single destination keeps inline-shape synthesis and imports
 * deduplicated). Segments after `@/` ARE the package directories.
 */
export const toApiExportPath = (tag: string, basePackage: string): string => {
  return toExportPathInPackage(basePackage, `${toTagBase(tag)}Api`)
}

/**
 * The implementation scaffold's export path — the same package as the tag
 * file, so the class needs no import of the interface it implements, and its
 * own file so `skmtc eject` can hand it over one tag at a time.
 */
export const toServiceImplementationExportPath = (tag: string, basePackage: string): string => {
  return toExportPathInPackage(basePackage, toServiceImplementationName(tag))
}

/**
 * The method name the service, the controller and the scaffold share: the
 * consumer's `serviceMethodName` rename, else `<method><Path>`. One function,
 * so the declaration and the delegation call stay in lockstep.
 */
export const toMethodName = (operation: OasOperation, enrichments: EnrichmentSchema): string => {
  return enrichments.subject?.serviceMethodName ??
    `${operation.method}${capitalize(camelCase(operation.path))}`
}

/** The base of `interface <Tag>Service`, in the tag's file. */
export const SpringServiceInterfaceBase = toKtOasOperationIndexBase<EnrichmentSchema>({
  id: denoJson.name,
  toIdentifierName: ({ operation }) => toServiceName(toApiTag(operation.tags)),
  toIdentifierType: () => ({ type: 'interface' }),
  toExportPath: ({ operation, enrichments }) =>
    toApiExportPath(toApiTag(operation.tags), enrichments.generator.basePackage),
  toEnrichmentSchema
})

/** The base of `class <Tag>Controller`, in the tag's file. */
export const SpringControllerClassBase = toKtOasOperationIndexBase<EnrichmentSchema>({
  id: denoJson.name,
  toIdentifierName: ({ operation }) => toControllerName(toApiTag(operation.tags)),
  toIdentifierType: () => ({ type: 'class' }),
  toExportPath: ({ operation, enrichments }) =>
    toApiExportPath(toApiTag(operation.tags), enrichments.generator.basePackage),
  toEnrichmentSchema
})

/** The base of `class Default<Tag>Service`, the scaffold, in its own file. */
export const SpringServiceImplementationBase = toKtOasOperationIndexBase<EnrichmentSchema>({
  id: denoJson.name,
  toIdentifierName: ({ operation }) => toServiceImplementationName(toApiTag(operation.tags)),
  toIdentifierType: () => ({ type: 'class' }),
  toExportPath: ({ operation, enrichments }) =>
    toServiceImplementationExportPath(toApiTag(operation.tags), enrichments.generator.basePackage),
  toEnrichmentSchema
})

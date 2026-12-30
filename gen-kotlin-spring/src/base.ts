/**
 * Identity: every name and every export path of the generator, and the bases
 * of its three Indexes. No other file builds a name or a path.
 *
 * The bases of the three methods are in `methodBase.ts`. A method's base
 * names its Index class, and an Index class extends a base from this file,
 * so one file for all six would import itself.
 */
import { capitalize, camelCase, decapitalize } from '@skmtc/core/strings'
import type { OasOperation } from '@skmtc/core/OasOperation'
import { toExportPathInPackage } from '@skmtc/gen-kotlin-jackson'
import { sanitize, toKtIndexBase, toKtParamsProjectionBase } from '@skmtc/lang-kotlin'
import type { EnrichmentSchema } from './enrichments.ts'
import type { SpringControllerMethod } from './SpringControllerMethod.ts'
import type { SpringImplementationMethod } from './SpringImplementationMethod.ts'
import type { SpringServiceMethod } from './SpringServiceMethod.ts'
import denoJson from '../deno.json' with { type: 'json' }

/**
 * A wire parameter name as a Kotlin one: `Api-Version` → `apiVersion`.
 *
 * `camelCase` joins the segments but leaves the first one's case alone, which
 * only shows on names that start capitalised — headers, mostly, since paths
 * and query strings are lowercase by convention.
 */
export const toParameterName = (name: string): string => {
  return sanitize(decapitalize(camelCase(name)), { type: 'identifier' }).toString()
}

/**
 * The tag an operation groups under: the FIRST tag, or `'Default'`
 * when untagged (a multi-tag operation joins its first tag only).
 */
export const toApiTag = (tags: readonly string[]): string => {
  return tags[0] ?? 'Default'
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
 * single destination keeps imports deduplicated). Segments after `@/`
 * ARE the package directories.
 */
export const toApiExportPath = (tag: string, basePackage: string): string => {
  return toExportPathInPackage(basePackage, `${toTagBase(tag)}Api`)
}

/**
 * The implementation scaffold's export path — the same package as the tag
 * file, so the class needs no import of the interface it implements, and its
 * own file so the class of one tag can be copied out at a time.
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
  return enrichments.subject
    .map(({ serviceMethodName }) => serviceMethodName)
    .valueOrElse(() => `${operation.method}${capitalize(camelCase(operation.path))}`)
}

/** What says which tag file it is: the tag, and the package of the generated files. */
export type TagParams = {
  tag: string
  /** The Kotlin package the files are written to: `_generator.basePackage`. */
  basePackage: string
}

/** What says where the error classes are: the package of the generated files. */
export type PackageParams = {
  basePackage: string
}

/** The base of `interface <Tag>Service`, in the tag's file. */
export const SpringServiceInterfaceBase = toKtIndexBase<SpringServiceMethod, TagParams>({
  id: denoJson.name,
  toIdentifierName: ({ params }) => toServiceName(params.tag),
  toIdentifierType: () => ({ type: 'interface' }),
  toExportPath: ({ params, toWorkspacePath }) =>
    toWorkspacePath(toApiExportPath(params.tag, params.basePackage))
})

/** The base of `class <Tag>Controller`, in the tag's file. */
export const SpringControllerClassBase = toKtIndexBase<SpringControllerMethod, TagParams>({
  id: denoJson.name,
  toIdentifierName: ({ params }) => toControllerName(params.tag),
  toIdentifierType: () => ({ type: 'class' }),
  toExportPath: ({ params, toWorkspacePath }) =>
    toWorkspacePath(toApiExportPath(params.tag, params.basePackage))
})

/** The base of `class Default<Tag>Service`, in a file of its own. */
export const SpringServiceImplementationBase = toKtIndexBase<SpringImplementationMethod, TagParams>({
  id: denoJson.name,
  toIdentifierName: ({ params }) => toServiceImplementationName(params.tag),
  toIdentifierType: () => ({ type: 'class' }),
  toExportPath: ({ params, toWorkspacePath }) =>
    toWorkspacePath(toServiceImplementationExportPath(params.tag, params.basePackage))
})

/** The file of the two error classes: `<basePackage>/ApiError.generated.kt`. */
const toApiErrorPath = (basePackage: string): string => toExportPathInPackage(basePackage, 'ApiError')

/** The base of `data class ApiError`. It has no subject: there is one for the run. */
export const ApiErrorBase = toKtParamsProjectionBase<PackageParams>({
  id: denoJson.name,
  toIdentifierName: () => 'ApiError',
  toIdentifierType: () => ({ type: 'data-class' }),
  toExportPath: ({ params, toWorkspacePath }) => toWorkspacePath(toApiErrorPath(params.basePackage))
})

/** The base of `class ApiErrorHandler`, in the file of `ApiError`. */
export const ApiErrorHandlerBase = toKtParamsProjectionBase<PackageParams>({
  id: denoJson.name,
  toIdentifierName: () => 'ApiErrorHandler',
  toIdentifierType: () => ({ type: 'class' }),
  toExportPath: ({ params, toWorkspacePath }) => toWorkspacePath(toApiErrorPath(params.basePackage))
})

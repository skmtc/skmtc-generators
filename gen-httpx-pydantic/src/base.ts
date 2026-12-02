import { camelCase } from '@skmtc/core/strings'
import { toEndpointName } from '@skmtc/core/naming'
import { withVariant } from '@skmtc/core/withVariant'
import type { OasOperation } from '@skmtc/core/OasOperation'
import { sanitizeIdentifier, snakeCase } from '@skmtc/lang-python'

// '@/' is the project's basePath: the folder of the Python package.

/** The package that holds one module for each resource. */
export const RESOURCES_ROOT = '@/resources'

/** The module of the client classes, which hold one accessor for each resource. */
export const CLIENT_PATH = '@/client.py'

/**
 * The hand-written modules that the generated classes extend. The code in
 * them is the same for every document, so it is not generated.
 * `base-files/` in this package has copies to start from.
 */
export const RESOURCE_BASE_PATH = '@/_resource.py'
export const CLIENT_BASE_PATH = '@/_base_client.py'

/**
 * The facts that differ between the blocking classes and the `asyncio`
 * ones. Each operation gives a method in both.
 */
export type Flavor = {
  /** What a class name starts with: `PetsResource`, `AsyncPetsResource`. */
  prefix: string
  functionType: 'def' | 'async-def'
  resourceBase: string
  clientBase: string
  /** What a method writes before its request. */
  returns: string
}

export const SYNC: Flavor = {
  prefix: '',
  functionType: 'def',
  resourceBase: 'SyncAPIResource',
  clientBase: 'SyncAPIClient',
  returns: 'return',
}

export const ASYNC: Flavor = {
  prefix: 'Async',
  functionType: 'async-def',
  resourceBase: 'AsyncAPIResource',
  clientBase: 'AsyncAPIClient',
  returns: 'return await',
}

/** The resource of an operation: its first tag. */
export const toTag = (operation: OasOperation): string =>
  operation.tags?.[0] ?? 'default'

/**
 * The class of a resource: `PetsResource`. A flavor puts its prefix
 * before it. The suffix keeps it apart from a model of the tag's name: the
 * `Batch` tag of the OpenAI document has a `Batch` model.
 */
export const toResourceName = (operation: OasOperation): string =>
  `${sanitizeIdentifier(camelCase(toTag(operation), { upperFirst: true }))}Resource`

/** The members of the hand-written base client. An accessor cannot replace one. */
const clientMembers: ReadonlySet<string> = new Set(['request', 'close'])

/**
 * The attribute of the client that gives a resource: `client.pets`. A tag
 * named as a member of the base client gets a trailing underscore: each
 * generated method calls `self._client.request`.
 */
export const toAccessorName = (operation: OasOperation): string => {
  const name = sanitizeIdentifier(snakeCase(toTag(operation)))

  return clientMembers.has(name) ? `${name}_` : name
}

/** The module of a resource, which holds both of its classes. */
export const toResourcePath = (operation: OasOperation): string =>
  `${RESOURCES_ROOT}/${toAccessorName(operation)}.py`

/**
 * The method of an operation, from its method and path, never from
 * `operationId`: `GET /pets/{petId}` is `get_api_pets_pet_id`.
 */
export const toMethodName = (
  operation: OasOperation,
  variant: string,
): string =>
  sanitizeIdentifier(snakeCase(withVariant(toEndpointName(operation), variant)))

/** The Python name of a parameter: `petId` is `pet_id`. */
export const toParameterName = (name: string): string =>
  sanitizeIdentifier(snakeCase(name))

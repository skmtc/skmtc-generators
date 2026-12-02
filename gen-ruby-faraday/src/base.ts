// No own-path export in core for toEndpointName and withVariant.
import { toEndpointName, withVariant } from '@skmtc/core'
import type { OasOperation } from '@skmtc/core/oas'
import { rubyObjectMethods } from '@skmtc/lang-ruby/keywords'
import { RubyName } from '@skmtc/lang-ruby/RubyName'

// '@/' is the project's basePath: the folder of the Ruby module. Every
// generated file is in that one folder, with the hand-written
// `client.rb` (`base-files/client.rb` in this package is a copy to start
// from). The files of one folder are one Ruby module, and refer to each
// other by name alone.

/** The hand-written file with the client, the error and the class of a service. */
export const CLIENT_PATH = '@/client.rb'

/** The file of the module that has one method for each service. */
export const SERVICES_PATH = '@/services.rb'

/** The module that the hand-written `Client` includes: `client.pets`. */
export const SERVICES_NAME = 'Services'

/** The hand-written class that each service is made from. */
export const SERVICE_BASE = 'Service'

/** The two expressions that hold a value, for the router of gen-ruby-data. */
export type Subject = {
  json: string
  ruby: string
}

/** The body of a request: the parameter `body` of a method. */
export const BODY: Subject = { json: 'body', ruby: 'body' }

/** The JSON value of a response: the variable `response` of a method. */
export const RESPONSE: Subject = { json: 'response', ruby: 'response' }

/** The service of an operation: its first tag. */
export const toTag = (operation: OasOperation): string =>
  operation.tags?.[0] ?? 'default'

/**
 * The names that an accessor of a service cannot have: the methods of
 * every Ruby object, and the members of the hand-written `Client`. Its
 * `@connection` is here because an accessor keeps its service in the
 * variable of its own name.
 */
const clientMembers: ReadonlySet<string> = new Set([
  ...rubyObjectMethods,
  'connection',
  'parse',
  'request',
])

/**
 * The method of `Services` that gives a service: `client.pets`. A tag
 * named as a member of the client gets the suffix `_api`:
 * `client.request_api`.
 */
export const toAccessorName = (operation: OasOperation): string => {
  const name = new RubyName(toTag(operation)).toSnake()

  return clientMembers.has(name) ? `${name}_api` : name
}

/**
 * The class of a service: `PetsService`. The suffix keeps it apart from a
 * model of the tag's name.
 */
export const toServiceName = (operation: OasOperation): string =>
  `${new RubyName(toTag(operation)).toConstant()}Service`

/** The file of a service, which holds its class and its methods. */
export const toServicePath = (operation: OasOperation): string =>
  `@/${new RubyName(toServiceName(operation)).toFileName()}.rb`

/**
 * The method of an operation, from its method and path, never from
 * `operationId`: `GET /pets/{petId}` is `get_api_pets_pet_id`.
 */
export const toMethodName = (
  operation: OasOperation,
  variant: string,
): string =>
  new RubyName(withVariant(toEndpointName(operation), variant)).toSnake()

/** The Ruby name of a parameter of a method: `petId` is `pet_id`. */
export const toParameterName = (name: string): string =>
  new RubyName(name).toSnake()

/**
 * The names that a parameter cannot have: the names that each method
 * declares, and the method of a service that a method reads.
 */
export const RESERVED_NAMES: readonly string[] = [
  BODY.ruby,
  RESPONSE.ruby,
  'escape',
]

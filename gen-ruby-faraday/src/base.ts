import type { GenerateContextType } from '@skmtc/core/generate'
import { toEndpointName } from '@skmtc/core/naming'
import type { OasOperation } from '@skmtc/core/OasOperation'
import { withVariant } from '@skmtc/core/withVariant'
import type { RubyDataSubject } from '@skmtc/gen-ruby-data'
import { rubyObjectMethods } from '@skmtc/lang-ruby/keywords'
import { RubyLocal } from '@skmtc/lang-ruby/RubyExpression'
import { RubyName } from '@skmtc/lang-ruby/RubyName'
import { toRubyIndexBase } from '@skmtc/lang-ruby/toRubyIndexBase'
import { toRubyOasOperationProjectionBase } from '@skmtc/lang-ruby/toRubyOasOperationProjectionBase'
import invariant from 'tiny-invariant'
import denoJson from '../deno.json' with { type: 'json' }
import type { EnrichmentSchema } from './enrichments.ts'
import type { Service } from './Service.ts'
import type { ServiceMethod } from './ServiceMethod.ts'

// '@/' is the project's basePath: the folder of the root module of the
// SDK. The services and the hand-written `client.rb`
// (`base-files/client.rb` in this package is a copy to start from) are
// in that folder, and so in the root module. The models of gen-ruby-data
// are in the module `Models` below it, so a model cannot have the name
// of a service or of a hand-written class. An inline body or response is
// a component of the parser, so it is a model in `Models` too.

/** The hand-written file with the client, the errors and the class of a service. */
export const CLIENT_PATH = '@/client.rb'

/** The module that the hand-written `Client` includes: `client.pets`. */
export const SERVICES_NAME = 'Services'

/** The hand-written class that each service is made from. */
export const SERVICE_BASE = 'Service'

/** The body of a request: the parameter `body` of a method. */
export const BODY: RubyDataSubject = {
  json: new RubyLocal('body'),
  ruby: new RubyLocal('body'),
}

/** The JSON value of a response: the variable `response` of a method. */
export const RESPONSE: RubyDataSubject = {
  json: new RubyLocal('response'),
  ruby: new RubyLocal('response'),
}

/**
 * The names that a parameter cannot have: the names that each method
 * declares, and the method of a service that a method reads.
 */
export const RESERVED_NAMES: readonly string[] = ['body', 'response', 'escape']

/**
 * The file of the module that has one method for each service:
 * `services.generated.rb`. The hand-written client names this file.
 */
const SERVICES_PATH = '@/services.rb'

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
 * The service of a tag: the names that the tag gives.
 */
export class OperationService {
  /** The tag as the document has it. */
  tag: string
  /**
   * The method of `Services` that gives the service: `pets`, for
   * `client.pets`. A tag named as a member of the client gets the suffix
   * `_api`: `client.request_api`.
   */
  accessor: string
  /** The class: `PetsService`. No hand-written class ends with `Service`. */
  className: string

  constructor(tag: string) {
    this.tag = tag

    const accessor = new RubyName(this.tag).toSnake()

    this.accessor = clientMembers.has(accessor) ? `${accessor}_api` : accessor
    this.className = `${new RubyName(this.tag).toConstant()}Service`
  }
}

/** The tag of an operation: its first tag. */
export const toTag = (operation: OasOperation): string => operation.tags[0] ?? 'default'

/** What says which service it is: the class that its tag gives. Two tags can give one class. */
export type ServiceParams = {
  /** The class: `PetsService`. */
  className: string
}

/** The service of an operation, as the entry asks for it. */
export const toServiceParams = (operation: OasOperation): ServiceParams => ({
  className: new OperationService(toTag(operation)).className,
})

type ToAccessorArgs = {
  context: GenerateContextType
  params: ServiceParams
}

/**
 * The accessor of a service: the one of the first tag of the document that
 * gives the class. The tags `v 1` and `v1` both give `V1Service`, and
 * their accessors are `v_1` and `v1`.
 */
export const toAccessor = ({ context, params }: ToAccessorArgs): string => {
  const tag = context.document.value.operations
    .map(toTag)
    .find((tag) => new OperationService(tag).className === params.className)

  invariant(tag !== undefined, `No tag of the document gives the class '${params.className}'`)

  return new OperationService(tag).accessor
}

/**
 * The base of a service: the class of one tag, in a file of its own. Its
 * superclass is the hand-written class that holds the client.
 */
export const ServiceBase = toRubyIndexBase<ServiceMethod, ServiceParams>({
  id: denoJson.name,
  toIdentifierName: ({ params }) => params.className,
  toIdentifierType: () => ({ type: 'class', typeName: SERVICE_BASE }),
  toExportPath: ({ name, toWorkspacePath }) =>
    toWorkspacePath(`@/${new RubyName(name).toFileName()}.rb`),
})

/** The base of the module of the services: the Index that holds the service of each tag. */
export const ServicesBase = toRubyIndexBase<Service>({
  id: denoJson.name,
  toIdentifierName: () => SERVICES_NAME,
  toIdentifierType: () => ({ type: 'module' }),
  toExportPath: ({ toWorkspacePath }) => toWorkspacePath(SERVICES_PATH),
})

/**
 * The base of the method of an operation. It has no file of its own: the
 * entry inserts it into the service of its tag. The name is from the
 * method and the path, never from `operationId`: `GET /pets/{petId}` is
 * `get_api_pets_pet_id`.
 */
export const ServiceMethodBase = toRubyOasOperationProjectionBase<EnrichmentSchema>({
  id: denoJson.name,
  toIdentifierName: ({ operation, variant }) =>
    new RubyName(withVariant(toEndpointName(operation), variant)).toSnake(),
  toIdentifierType: () => ({ type: 'method' }),
})

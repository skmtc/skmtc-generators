import { applyGeneratedSuffix } from '@skmtc/core/applyGeneratedSuffix'
import type { GenerateContextType } from '@skmtc/core/generate'
import { toEndpointName } from '@skmtc/core/naming'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { OasOperationIndexProjection } from '@skmtc/core/oasOperationTypes'
import { withVariant } from '@skmtc/core/withVariant'
import type { RubyDataSubject } from '@skmtc/gen-ruby-data'
import { rubyObjectMethods } from '@skmtc/lang-ruby/keywords'
import { RubyLocal } from '@skmtc/lang-ruby/RubyExpression'
import { RubyName } from '@skmtc/lang-ruby/RubyName'
import { toRubyOasOperationIndexBase } from '@skmtc/lang-ruby/toRubyOasOperationIndexBase'
import { toRubyOasOperationProjectionBase } from '@skmtc/lang-ruby/toRubyOasOperationProjectionBase'
import denoJson from '../deno.json' with { type: 'json' }
import type { EnrichmentSchema } from './enrichments.ts'

// '@/' is the project's basePath: the folder of the root module of the
// SDK. The services and the hand-written `client.rb`
// (`base-files/client.rb` in this package is a copy to start from) are
// in that folder, and so in the root module. The models of gen-ruby-data
// are in the module `Models` below it, so a model cannot have the name
// of a service or of a hand-written class. Its inline classes are in the
// module `Inline` of the root module, which no service has as a name.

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
 * `services.generated.rb`. The hand-written client names this file. The
 * engine adds the suffix of generated files to the path of a service.
 * This path gets the same one.
 */
export class ServicesFile {
  path: string

  constructor(context: GenerateContextType) {
    this.path = applyGeneratedSuffix(
      '@/services.rb',
      context.settings?.generatedSuffix ?? '.generated',
    )
  }
}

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
 * The service of an operation, which is its first tag: the names that
 * the tag gives.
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
  /** The file of the class, which holds its methods. */
  path: string

  constructor(operation: OasOperation) {
    this.tag = operation.tags?.[0] ?? 'default'

    const accessor = new RubyName(this.tag).toSnake()

    this.accessor = clientMembers.has(accessor) ? `${accessor}_api` : accessor
    this.className = `${new RubyName(this.tag).toConstant()}Service`
    this.path = `@/${new RubyName(this.className).toFileName()}.rb`
  }
}

/**
 * The base of a service: the class of one tag, in a file of its own. Its
 * superclass is the hand-written class that holds the client.
 */
export const ServiceBase = toRubyOasOperationIndexBase<EnrichmentSchema>({
  id: denoJson.name,
  toIdentifierName: ({ operation }) =>
    new OperationService(operation).className,
  toIdentifierType: () => ({ type: 'class', typeName: SERVICE_BASE }),
  toExportPath: ({ operation }) => new OperationService(operation).path,
})

/**
 * The base of the method of an operation: a member of `index`, the
 * service of its tag. The name is from the method and the path, never
 * from `operationId`: `GET /pets/{petId}` is `get_api_pets_pet_id`.
 *
 * The service class is an argument because its file reads this one. So
 * this file imports no projection, and any file can load first.
 */
export const toServiceMethodBase = (index: OasOperationIndexProjection) =>
  toRubyOasOperationProjectionBase<EnrichmentSchema>({
    id: denoJson.name,
    toIdentifierName: ({ operation, variant }) =>
      new RubyName(withVariant(toEndpointName(operation), variant)).toSnake(),
    toIdentifierType: () => ({ type: 'method' }),
    toIndex: () => index,
  })

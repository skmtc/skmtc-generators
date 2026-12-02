import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasOperation } from '@skmtc/core/oas'
import { createModule } from '@skmtc/lang-ruby/createIdentifier'
import { defineAndRegister } from '@skmtc/lang-ruby/register'
import { RubyBody } from '@skmtc/lang-ruby/RubyBody'
import { RubyMethod } from '@skmtc/lang-ruby/RubyMethod'
import { RubySnippet } from '@skmtc/lang-ruby/RubySnippet'
import { RubyYardReturn } from '@skmtc/lang-ruby/RubyYard'
import {
  SERVICES_NAME,
  SERVICES_PATH,
  toAccessorName,
  toServiceName,
} from './base.ts'

type AddArgs = {
  operation: OasOperation
  /** The file of the service of the operation. */
  path: string
}

/**
 * The services of the client: a module with one method for each tag. The
 * hand-written `Client` includes the module, so a caller writes
 * `client.pets`.
 *
 * ```ruby
 * # One method for each service of the API. A Client includes this module.
 * module Services
 *   # @return [PetsService]
 *   def pets
 *     @pets ||= PetsService.new(self)
 *   end
 * end
 * ```
 *
 * Many operations share a tag, so this is an accumulator: the entry finds
 * or makes it, and gives it each operation. The first operation of a tag
 * adds the service.
 */
export class Services extends RubySnippet {
  description =
    `One method for each service of the API. A Client includes this module.`
  /** The class of each service, by its accessor. */
  services: Map<string, string> = new Map()
  accessors: ServiceAccessor[] = []
  body: RubyBody

  constructor({ context }: { context: GenerateContextType }) {
    super({ context })

    // The body reads the array when it renders: the services arrive later.
    this.body = new RubyBody(this.accessors)
  }

  /**
   * Adds the service of the operation's tag, unless the module has it.
   * Two tags can give one accessor (`request` and `request api` both
   * give `request_api`), and the module can hold one of them only, so
   * that stops the run.
   */
  add({ operation, path }: AddArgs): void {
    const name = toAccessorName(operation)
    const serviceName = toServiceName(operation)
    const existing = this.services.get(name)

    if (existing !== undefined && existing !== serviceName) {
      throw new Error(
        `The tags of '${existing}' and '${serviceName}' both give the method '${name}' of the client. Give one of the two tags another name: in the document, or with an overlay when the document is not yours.`,
      )
    }

    if (existing === undefined) {
      this.services.set(name, serviceName)
      this.accessors.push(new ServiceAccessor({ name, serviceName }))

      // The class is loaded on the first call of its accessor.
      this.register({
        imports: [{ path, name: serviceName }],
        destinationPath: SERVICES_PATH,
      })
    }
  }

  override toString(): string {
    return `${this.body}`
  }
}

type ServiceAccessorArgs = {
  name: string
  serviceName: string
}

/**
 * The method that gives one service. A client makes each service once,
 * on the first call.
 *
 * ```ruby
 * # @return [PetsService]
 * def pets
 *   @pets ||= PetsService.new(self)
 * end
 * ```
 */
class ServiceAccessor {
  method: RubyMethod

  constructor({ name, serviceName }: ServiceAccessorArgs) {
    this.method = new RubyMethod({
      name,
      statements: [new ServiceInstance({ name, serviceName })],
      documentation: new RubyYardReturn({ type: serviceName }),
    })
  }

  toString(): string {
    return `${this.method}`
  }
}

/** The one service of a client, made on the first read: `@pets ||= PetsService.new(self)`. */
class ServiceInstance {
  name: string
  serviceName: string

  constructor({ name, serviceName }: ServiceAccessorArgs) {
    this.name = name
    this.serviceName = serviceName
  }

  toString(): string {
    return `@${this.name} ||= ${this.serviceName}.new(self)`
  }
}

/** The services of this run: found, or made on the first call. */
export const toServices = (context: GenerateContextType): Services => {
  const existing = context.findDefinition({
    name: SERVICES_NAME,
    exportPath: SERVICES_PATH,
  })

  if (existing?.value instanceof Services) {
    return existing.value
  }

  return defineAndRegister(context, {
    identifier: createModule(SERVICES_NAME),
    value: new Services({ context }),
    destinationPath: SERVICES_PATH,
  }).value
}

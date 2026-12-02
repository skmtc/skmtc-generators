import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasOperation } from '@skmtc/core/OasOperation'
import { createModule } from '@skmtc/lang-ruby/createIdentifier'
import { defineAndRegister } from '@skmtc/lang-ruby/register'
import { RubyBody } from '@skmtc/lang-ruby/RubyBody'
import {
  RubyInlineArguments,
  RubyLocal,
  RubyMemoized,
  RubySend,
} from '@skmtc/lang-ruby/RubyExpression'
import { RubyMethod } from '@skmtc/lang-ruby/RubyMethod'
import { RubyNameScope } from '@skmtc/lang-ruby/RubyNameScope'
import { RubySnippet } from '@skmtc/lang-ruby/RubySnippet'
import { RubyYardReturn } from '@skmtc/lang-ruby/RubyYard'
import { OperationService, SERVICES_NAME, ServicesFile } from './base.ts'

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
    'One method for each service of the API. A Client includes this module.'
  /** The classes of the services that the module has. */
  classNames: Set<string> = new Set()
  /** Two tags can give one accessor. The second one gets a number. */
  names: RubyNameScope = new RubyNameScope()
  accessors: ServiceAccessor[] = []
  body: RubyBody

  constructor({ context }: { context: GenerateContextType }) {
    super({ context })

    // The body reads the array when it renders: the services arrive later.
    this.body = new RubyBody(this.accessors)
  }

  /** The services of this run: found, or made on the first call. */
  static of(context: GenerateContextType): Services {
    const { path } = new ServicesFile(context)

    const existing = context.findDefinition({
      name: SERVICES_NAME,
      exportPath: path,
    })

    return existing?.value instanceof Services
      ? existing.value
      : defineAndRegister(context, {
        identifier: createModule(SERVICES_NAME),
        value: new Services({ context }),
        destinationPath: path,
      }).value
  }

  /** Adds the service of the operation's tag, unless the module has it. */
  add({ operation, path }: AddArgs): void {
    const { accessor, className } = new OperationService(operation)

    if (!this.classNames.has(className)) {
      this.classNames.add(className)

      this.accessors.push(
        new ServiceAccessor({ name: this.names.claim(accessor), className }),
      )

      // The class is loaded on the first call of its accessor.
      this.register({
        imports: [{ path, name: className }],
        destinationPath: new ServicesFile(this.context).path,
      })
    }
  }

  override toString(): string {
    return `${this.body}`
  }
}

type ServiceAccessorArgs = {
  name: string
  className: string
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

  constructor({ name, className }: ServiceAccessorArgs) {
    this.method = new RubyMethod({
      name,
      statements: [
        new RubyMemoized({
          name,
          value: new RubySend({
            subject: className,
            method: 'new',
            arguments: new RubyInlineArguments([new RubyLocal('self')]),
          }),
        }),
      ],
      documentation: new RubyYardReturn({ type: className }),
    })
  }

  toString(): string {
    return `${this.method}`
  }
}

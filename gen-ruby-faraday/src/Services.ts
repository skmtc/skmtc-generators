import type { DefinitionBase } from '@skmtc/core/Definition'
import type { IndexConstructorArgs } from '@skmtc/core/toIndexBase'
import { nothing, Present } from '@skmtc/core/Nothing'
import { RubyBody } from '@skmtc/lang-ruby/RubyBody'
import {
  RubyInlineArguments,
  RubyLocal,
  RubyMemoized,
  RubySend,
} from '@skmtc/lang-ruby/RubyExpression'
import { RubyMethod } from '@skmtc/lang-ruby/RubyMethod'
import { RubyNameScope } from '@skmtc/lang-ruby/RubyNameScope'
import { RubyYardReturn } from '@skmtc/lang-ruby/RubyYard'
import { ServicesBase, toAccessor } from './base.ts'
import type { Service } from './Service.ts'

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
 * It is an Index: the entry inserts the service of each tag into it, and
 * the file of the module loads the file of the service.
 */
export class Services extends ServicesBase {
  // The comment above the declaration: Ruby's definition reads it here.
  description = new Present(
    'One method for each service of the API. A Client includes this module.',
  )
  /** Two tags can give one accessor. The second one gets a number. */
  names: RubyNameScope = new RubyNameScope()
  accessors: ServiceAccessor[] = []
  body: RubyBody

  constructor(args: IndexConstructorArgs) {
    super(args)

    // The body reads the array when it renders: the services arrive later.
    this.body = new RubyBody(this.accessors)
  }

  /** Adds a service, and its accessor the first time. */
  override addDefinition(definition: DefinitionBase<Service>): void {
    const count = this.definitions.length

    super.addDefinition(definition)

    if (this.definitions.length > count) {
      this.accessors.push(
        new ServiceAccessor({
          name: this.names.claim(
            toAccessor({ context: this.context, params: definition.value.params }),
          ),
          className: definition.identifier.name,
        }),
      )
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
            arguments: new Present(
              new RubyInlineArguments([new RubyLocal('self')]),
            ),
          }),
        }),
      ],
      documentation: new Present(
        new RubyYardReturn({ type: className, description: nothing }),
      ),
    })
  }

  toString(): string {
    return `${this.method}`
  }
}

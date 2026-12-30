import type { DefinitionBase } from '@skmtc/core/Definition'
import { nothing, Present } from '@skmtc/core/Nothing'
import type { IndexConstructorArgs } from '@skmtc/core/toIndexBase'
import { PhpPropertyAccess } from '@skmtc/lang-php/PhpAccess'
import { PhpNew } from '@skmtc/lang-php/PhpCall'
import { PhpClassValue } from '@skmtc/lang-php/PhpClassValue'
import { PhpMethod } from '@skmtc/lang-php/PhpMethod'
import { PhpMethodSet } from '@skmtc/lang-php/PhpMethodSet'
import { PhpReturn } from '@skmtc/lang-php/PhpReturn'
import {
  ClientBase,
  type ServiceParams,
  TRANSPORT_NAME,
  TRANSPORT_PATH,
  TRANSPORT_PROPERTY,
} from './base.ts'
import type { Service } from './Service.ts'
import { TransportConstructor } from './TransportConstructor.ts'

/**
 * The client of the API: a class with one method for each tag, which
 * gives the service of the tag. A caller writes
 * `$client->pets()->getApiPets()`.
 *
 * ```php
 * /**
 *  * The client of the API. It has one method for each service.
 *  *\/
 * final readonly class Client
 * {
 *     public function __construct(
 *         private ApiTransport $transport,
 *     ) {
 *     }
 *
 *     public function pets(): PetsService
 *     {
 *         return new PetsService($this->transport);
 *     }
 * }
 * ```
 *
 * It is an Index: the entry inserts the service of each tag into it
 * (`transform` in `mod.ts`), and the file of the client imports the
 * service.
 */
export class Client extends ClientBase {
  // The doc comment above the declaration: PHP's definition reads it here.
  description = new Present(
    'The client of the API. It has one method for each service.',
  )
  /** The method of each service, in the order that the services arrive. */
  accessors: ServiceAccessor[] = []
  value: PhpClassValue

  constructor(args: IndexConstructorArgs) {
    super(args)

    // The method set reads the array when it renders: the services arrive
    // after this constructor.
    this.value = new PhpClassValue({
      members: [
        new PhpMethodSet({
          members: [new TransportConstructor()],
          methods: this.accessors,
        }),
      ],
    })

    this.register({
      imports: [{ name: TRANSPORT_NAME, path: TRANSPORT_PATH }],
    })
  }

  /** Adds a service, and its method the first time. */
  override addDefinition(definition: DefinitionBase<Service>): void {
    const count = this.definitions.length

    super.addDefinition(definition)

    if (this.definitions.length > count) {
      this.accessors.push(definition.value.accessor)
    }
  }

  override toString(): string {
    return `${this.value}`
  }
}

/**
 * The method of the client that gives one service:
 *
 * ```php
 * public function pets(): PetsService
 * {
 *     return new PetsService($this->transport);
 * }
 * ```
 */
export class ServiceAccessor extends PhpMethod {
  constructor({ accessor, className }: ServiceParams) {
    super({
      name: accessor,
      modifiers: ['public'],
      parameters: [],
      returnType: className,
      description: nothing,
      statements: [
        new PhpReturn(
          new PhpNew({
            className,
            arguments: [new PhpPropertyAccess({ name: TRANSPORT_PROPERTY })],
          }),
        ),
      ],
    })
  }
}

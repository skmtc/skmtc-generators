import { Maybe } from '@skmtc/core/Nothing'
import type { IndexConstructorArgs } from '@skmtc/core/toIndexBase'
import { PhpClassValue } from '@skmtc/lang-php/PhpClassValue'
import { PhpMethodSet } from '@skmtc/lang-php/PhpMethodSet'
import {
  OperationService,
  ServiceBase,
  type ServiceParams,
  TRANSPORT_NAME,
  TRANSPORT_PATH,
} from './base.ts'
import { ServiceAccessor } from './Client.ts'
import { TransportConstructor } from './TransportConstructor.ts'

/**
 * The service of one tag: a class with one method for each of its
 * operations.
 *
 * ```php
 * /**
 *  * Everything about your pets.
 *  *\/
 * final readonly class PetsService
 * {
 *     public function __construct(
 *         private ApiTransport $transport,
 *     ) {
 *     }
 *
 *     public function getApiPets(…): array
 *     {
 *         …
 *     }
 * }
 * ```
 */
export class Service extends ServiceBase {
  // The doc comment above the declaration: PHP's definition reads it here.
  description: Maybe<string>
  value: PhpClassValue
  /** The method of the client that gives the service. */
  accessor: ServiceAccessor

  constructor(args: IndexConstructorArgs<ServiceParams>) {
    super(args)

    const { context, params } = args

    this.accessor = new ServiceAccessor({
      accessor: params.accessor,
      className: this.settings.identifier.name,
    })

    this.description = Maybe.fromUndefined(
      context.document.value.tags.find(({ name }) =>
        new OperationService(name).className === params.className
      ),
    ).map((tag) => tag.description)

    // The method set reads `definitions` when it renders: the methods
    // arrive after this constructor.
    this.value = new PhpClassValue({
      members: [
        new PhpMethodSet({
          members: [new TransportConstructor()],
          methods: this.definitions,
        }),
      ],
    })

    this.register({
      imports: [{ name: TRANSPORT_NAME, path: TRANSPORT_PATH }],
    })
  }

  override toString(): string {
    return `${this.value}`
  }
}

import { Maybe } from '@skmtc/core/Nothing'
import type { OasOperationIndexConstructorArgs } from '@skmtc/core/toOasOperationIndexBase'
import { PhpClassValue } from '@skmtc/lang-php/PhpClassValue'
import { PhpMethodSet } from '@skmtc/lang-php/PhpMethodSet'
import {
  OperationService,
  ServiceBase,
  TRANSPORT_NAME,
  TRANSPORT_PATH,
} from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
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

  constructor(args: OasOperationIndexConstructorArgs<EnrichmentSchema>) {
    super(args)

    const { context, operation } = args
    const { tag } = new OperationService(operation)

    this.description = Maybe.fromUndefined(
      context.document.value.tags?.find(({ name }) => name === tag)
        ?.description,
    )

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

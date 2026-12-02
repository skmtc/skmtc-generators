// No own-path export in core: OasOperationIndexConstructorArgs.
import type { OasOperationIndexConstructorArgs } from '@skmtc/core'
import { PhpClassValue } from '@skmtc/lang-php/PhpClassValue'
import { PhpMethodSet } from '@skmtc/lang-php/PhpMethodSet'
import { toPhpOasOperationIndexBase } from '@skmtc/lang-php/toPhpOasOperationIndexBase'
import denoJson from '../deno.json' with { type: 'json' }
import {
  toServiceName,
  toServicePath,
  toTag,
  TRANSPORT_NAME,
  TRANSPORT_PATH,
} from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { TransportConstructor } from './TransportConstructor.ts'

const ServiceBase = toPhpOasOperationIndexBase<EnrichmentSchema>({
  id: denoJson.name,
  toIdentifierName: ({ operation }) => toServiceName(operation),
  toIdentifierType: () => ({ type: 'class', typeName: 'final readonly' }),
  toExportPath: ({ operation }) => toServicePath(operation),
})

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
 *         private Transport $transport,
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
  description: string | undefined
  value: PhpClassValue

  constructor(args: OasOperationIndexConstructorArgs<EnrichmentSchema>) {
    super(args)

    const { context, operation } = args

    const document = context.document.type === 'oas'
      ? context.document.value
      : undefined

    this.description = document?.tags?.find((tag) =>
      tag.name === toTag(operation)
    )?.description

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

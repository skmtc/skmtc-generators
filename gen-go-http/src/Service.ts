import { Maybe } from '@skmtc/core/Nothing'
import type { OasOperationIndexConstructorArgs } from '@skmtc/core/toOasOperationIndexBase'
import { GoMethodSet, toGoOasOperationIndexBase } from '@skmtc/lang-go'
import denoJson from '../deno.json' with { type: 'json' }
import { SERVICE_BASE, toServiceName, toServicePath, toTag } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'

const ServiceBase = toGoOasOperationIndexBase<EnrichmentSchema>({
  id: denoJson.name,
  toIdentifierName: ({ operation }) => toServiceName(operation),
  toIdentifierType: () => ({ type: 'type' }),
  toExportPath: ({ operation }) => toServicePath(operation),
})

/**
 * The service of one tag: a type with one method for each of its
 * operations.
 *
 * ```go
 * // Everything about your pets.
 * type PetsService service
 *
 * func (s *PetsService) GetAPIPets(…) … { … }
 * ```
 *
 * The type is made from the hand-written `service`, which holds the
 * client.
 */
export class Service extends ServiceBase {
  // The comment above the declaration: Go's definition reads it here.
  description: string | undefined
  value: GoMethodSet

  constructor(args: OasOperationIndexConstructorArgs<EnrichmentSchema>) {
    super(args)

    const { context, operation } = args

    const document = context.document.type === 'oas' ? context.document.value : undefined

    const tag = document?.tags?.find((tag) => tag.name === toTag(operation))

    // Go's definition reads a string, or `undefined` for none.
    this.description = Maybe.fromUndefined(tag)
      .map((tag) => tag.description)
      .valueOr(undefined)

    // The method set reads `definitions` when it renders: the methods
    // arrive after this constructor.
    this.value = new GoMethodSet({
      underlying: SERVICE_BASE,
      methods: this.definitions,
    })
  }

  override toString(): string {
    return `${this.value}`
  }
}

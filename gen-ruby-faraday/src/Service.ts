import type { OasOperationIndexConstructorArgs } from '@skmtc/core/toOasOperationIndexBase'
import { RubyBody } from '@skmtc/lang-ruby/RubyBody'
import { toRubyOasOperationIndexBase } from '@skmtc/lang-ruby/toRubyOasOperationIndexBase'
import denoJson from '../deno.json' with { type: 'json' }
import { CLIENT_PATH, OperationService, SERVICE_BASE } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'

const ServiceBase = toRubyOasOperationIndexBase<EnrichmentSchema>({
  id: denoJson.name,
  toIdentifierName: ({ operation }) =>
    new OperationService(operation).className,
  // The superclass is the hand-written class that holds the client.
  toIdentifierType: () => ({ type: 'class', typeName: SERVICE_BASE }),
  toExportPath: ({ operation }) => new OperationService(operation).path,
})

/**
 * The service of one tag: a class with one method for each of its
 * operations.
 *
 * ```ruby
 * # Everything about your pets.
 * class PetsService < Service
 *   def get_api_pets(…)
 *     …
 *   end
 * end
 * ```
 *
 * The class is made from the hand-written `Service`, which holds the
 * client.
 */
export class Service extends ServiceBase {
  // The comment above the declaration: Ruby's definition reads it here.
  description: string | undefined
  body: RubyBody

  constructor(args: OasOperationIndexConstructorArgs<EnrichmentSchema>) {
    super(args)

    const { context, operation } = args
    const { tag } = new OperationService(operation)

    const document = context.document.type === 'oas'
      ? context.document.value
      : undefined

    this.description = document?.tags?.find(({ name }) => name === tag)
      ?.description

    // The body reads `definitions` when it renders: the methods arrive
    // after this constructor.
    this.body = new RubyBody(this.definitions)

    // The file of a service can be the first that a program loads.
    this.register({ imports: [{ path: CLIENT_PATH, name: SERVICE_BASE }] })
  }

  override toString(): string {
    return `${this.body}`
  }
}

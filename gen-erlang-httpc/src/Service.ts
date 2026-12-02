import type { OasOperationIndexConstructorArgs } from '@skmtc/core'
import { ErlangModule } from '@skmtc/lang-erlang/ErlangModule'
import { toErlangOasOperationIndexBase } from '@skmtc/lang-erlang/toErlangOasOperationIndexBase'
import denoJson from '../deno.json' with { type: 'json' }
import { toServiceName, toServicePath, toTag } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'

const ServiceBase = toErlangOasOperationIndexBase<EnrichmentSchema>({
  id: denoJson.name,
  toIdentifierName: ({ operation }) => toServiceName(operation),
  toIdentifierType: () => ({ type: 'module' }),
  toExportPath: ({ operation }) => toServicePath(operation),
})

/**
 * The service of one tag: a module with one function for each of its
 * operations.
 *
 * ```erlang
 * -module(pets_api).
 *
 * -moduledoc "Everything about your pets.".
 * -export([get_api_pets/2, create_api_pets/2]).
 *
 * get_api_pets(Client, Params) -> … .
 * ```
 */
export class Service extends ServiceBase {
  value: ErlangModule

  constructor(args: OasOperationIndexConstructorArgs<EnrichmentSchema>) {
    super(args)

    const { context, operation } = args

    const document = context.document.type === 'oas'
      ? context.document.value
      : undefined

    // The module reads `definitions` when it renders: the functions
    // arrive after this constructor.
    this.value = new ErlangModule({
      description: document?.tags?.find((tag) => tag.name === toTag(operation))
        ?.description,
      functions: this.definitions,
    })
  }

  override toString(): string {
    return `${this.value}`
  }
}

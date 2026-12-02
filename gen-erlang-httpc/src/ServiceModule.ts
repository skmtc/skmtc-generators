import type { GenerateContextType } from '@skmtc/core/generate'
import { ErlangDoc } from '@skmtc/lang-erlang/ErlangDoc'
import { ErlangSnippet } from '@skmtc/lang-erlang/ErlangSnippet'
import type { Service } from './base.ts'

type ServiceModuleArgs = {
  context: GenerateContextType
  service: Service
}

/**
 * The module of a service: its `-moduledoc`, from the description that
 * the document gives the tag.
 *
 * ```erlang
 * -moduledoc "Everything about your pets.".
 * ```
 *
 * Each function of the service registers it, and the file keeps the
 * first. The file writes the `-module` line above it and the export
 * attributes below it.
 */
export class ServiceModule extends ErlangSnippet {
  doc: ErlangDoc

  constructor({ context, service }: ServiceModuleArgs) {
    super({ context })

    const document = context.document.type === 'oas'
      ? context.document.value
      : undefined

    this.doc = new ErlangDoc({
      text: document?.tags?.find((tag) => tag.name === service.tag)
        ?.description,
      attribute: 'moduledoc',
    })
  }

  override toString(): string {
    return `${this.doc}`
  }
}

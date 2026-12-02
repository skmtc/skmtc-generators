import type { OasOperationIndexConstructorArgs } from '@skmtc/core/toOasOperationIndexBase'
import { ScalaClass } from '@skmtc/lang-scala/ScalaClass'
import { ScalaDoc } from '@skmtc/lang-scala/ScalaDoc'
import { ScalaParameter } from '@skmtc/lang-scala/ScalaParameter'
import { toScalaOasOperationIndexBase } from '@skmtc/lang-scala/toScalaOasOperationIndexBase'
import denoJson from '../deno.json' with { type: 'json' }
import { CLIENT, CLIENT_NAME, toServiceName, toServicePath, toTag } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'

const ServiceBase = toScalaOasOperationIndexBase<EnrichmentSchema>({
  id: denoJson.name,
  toIdentifierName: ({ operation }) => toServiceName(operation),
  toIdentifierType: () => ({ type: 'class' }),
  toExportPath: ({ operation }) => toServicePath(operation),
})

/**
 * The service of one tag: a class with one method for each of its
 * operations.
 *
 * ```scala
 * /** Everything about your pets. *\/
 * final class PetsService(client: Client):
 *
 *   def getApiPets( … ): … = …
 * ```
 *
 * The class gets the hand-written `Client`, which makes each request.
 */
export class Service extends ServiceBase {
  // The comment above the declaration: Scala's definition reads it here.
  doc: ScalaDoc
  value: ScalaClass

  constructor(args: OasOperationIndexConstructorArgs<EnrichmentSchema>) {
    super(args)

    const { context, operation } = args

    const document = context.document.type === 'oas' ? context.document.value : undefined

    this.doc = new ScalaDoc({
      description: document?.tags?.find((tag) => tag.name === toTag(operation))?.description,
    })

    // The class reads `definitions` when it renders: the methods arrive
    // after this constructor.
    this.value = new ScalaClass({
      parameters: [new ScalaParameter({ name: CLIENT, type: CLIENT_NAME })],
      members: this.definitions,
    })
  }

  override toString(): string {
    return `${this.value}`
  }
}

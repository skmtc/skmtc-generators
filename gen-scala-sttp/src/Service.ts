import type { OasOperationIndexConstructorArgs } from '@skmtc/core/toOasOperationIndexBase'
import { createTrait } from '@skmtc/lang-scala/createIdentifier'
import { defineAndRegister } from '@skmtc/lang-scala/register'
import { ScalaClass } from '@skmtc/lang-scala/ScalaClass'
import { ScalaDoc } from '@skmtc/lang-scala/ScalaDoc'
import { ScalaParameter } from '@skmtc/lang-scala/ScalaParameter'
import { CLIENT, CLIENT_NAME, SERVICES_NAME, ServiceBase, toServicesPath, toTag } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import { Services } from './Services.ts'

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

    // The client gets the service by the name the engine gave it: a model
    // of the same name gives the service a number (`PetsService2`).
    // `Services` is one definition for the run, found or made here.
    const destinationPath = toServicesPath(context)
    const existing = context.findDefinition({ name: SERVICES_NAME, exportPath: destinationPath })

    const services = existing?.value instanceof Services ? existing.value : defineAndRegister(context, {
      identifier: createTrait(SERVICES_NAME),
      value: new Services({ context }),
      destinationPath,
    }).value

    services.add({ operation, serviceName: this.settings.identifier.name })
  }

  override toString(): string {
    return `${this.value}`
  }
}

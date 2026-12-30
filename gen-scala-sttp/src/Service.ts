import { Maybe, nothing } from '@skmtc/core/Nothing'
import type { IndexConstructorArgs } from '@skmtc/core/toIndexBase'
import { ScalaClass } from '@skmtc/lang-scala/ScalaClass'
import { ScalaParameter } from '@skmtc/lang-scala/ScalaParameter'
import { CLIENT, CLIENT_NAME, ServiceBase, type ServiceParams, toServiceName } from './base.ts'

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
  description: Maybe<string>
  value: ScalaClass

  constructor(args: IndexConstructorArgs<ServiceParams>) {
    super(args)

    const { context, params } = args

    this.description = Maybe.fromUndefined(
      context.document.value.tags.find((tag) => toServiceName(tag.name) === params.serviceName),
    ).map(({ description }) => description)

    // The class reads `definitions` when it renders: the methods arrive
    // after this constructor.
    this.value = new ScalaClass({
      parameters: [new ScalaParameter({ name: CLIENT, type: CLIENT_NAME, defaultValue: nothing })],
      members: this.definitions,
    })
  }

  override toString(): string {
    return `${this.value}`
  }
}

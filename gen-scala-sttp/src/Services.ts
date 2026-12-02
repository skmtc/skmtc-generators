import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasOperation } from '@skmtc/core/oas'
import { createTrait } from '@skmtc/lang-scala/createIdentifier'
import { defineAndRegister } from '@skmtc/lang-scala/register'
import { ScalaSnippet } from '@skmtc/lang-scala/ScalaSnippet'
import { ScalaTrait } from '@skmtc/lang-scala/ScalaTrait'
import {
  CLIENT_NAME,
  SERVICES_NAME,
  SERVICES_PATH,
  toAccessorName,
  toServiceName,
} from './base.ts'

/**
 * The services of the client: a trait with one member for each tag. The
 * hand-written `Client` extends the trait, so a caller writes
 * `client.pets`.
 *
 * ```scala
 * /** One service for each tag of the API. A Client extends it. *\/
 * trait Services:
 *   this: Client =>
 *
 *   lazy val pets: PetsService = PetsService(this)
 * ```
 *
 * Many operations share a tag, so this is an accumulator: the entry finds
 * or makes it, and gives it each operation. The first operation of a tag
 * adds the service.
 */
export class Services extends ScalaSnippet {
  // The comment above the declaration: Scala's definition reads it here.
  description = `One service for each tag of the API. A ${CLIENT_NAME} extends it.`
  /** The class of each service, by its member. */
  services: Map<string, string> = new Map()
  accessors: ServiceAccessor[] = []
  value: ScalaTrait

  constructor({ context }: { context: GenerateContextType }) {
    super({ context })

    // The trait reads the array when it renders: the services arrive later.
    this.value = new ScalaTrait({ selfType: CLIENT_NAME, members: this.accessors })
  }

  /**
   * Adds the service of the operation's tag, unless the trait has it.
   * Two tags can give one member (`request` and `request api` both give
   * `requestApi`), and the trait can hold one of them only, so that stops
   * the run.
   */
  add(operation: OasOperation): void {
    const name = toAccessorName(operation)
    const serviceName = toServiceName(operation)
    const existing = this.services.get(name)

    if (existing !== undefined && existing !== serviceName) {
      throw new Error(
        `The tags of '${existing}' and '${serviceName}' both give the member '${name}' of the ` +
          `client. Give one of the two tags another name: in the document, or with an overlay ` +
          `when the document is not yours.`,
      )
    }

    if (existing === undefined) {
      this.services.set(name, serviceName)
      this.accessors.push(new ServiceAccessor({ name, serviceName }))
    }
  }

  override toString(): string {
    return `${this.value}`
  }
}

type ServiceAccessorArgs = {
  name: string
  serviceName: string
}

/**
 * One service of the trait: `lazy val pets: PetsService = PetsService(this)`.
 * The service is made when a caller first reads it.
 */
class ServiceAccessor {
  name: string
  serviceName: string

  constructor({ name, serviceName }: ServiceAccessorArgs) {
    this.name = name
    this.serviceName = serviceName
  }

  toString(): string {
    return `lazy val ${this.name}: ${this.serviceName} = ${this.serviceName}(this)`
  }
}

/** The services of this run: found, or made on the first call. */
export const toServices = (context: GenerateContextType): Services => {
  const existing = context.findDefinition({ name: SERVICES_NAME, exportPath: SERVICES_PATH })

  if (existing?.value instanceof Services) {
    return existing.value
  }

  return defineAndRegister(context, {
    identifier: createTrait(SERVICES_NAME),
    value: new Services({ context }),
    destinationPath: SERVICES_PATH,
  }).value
}

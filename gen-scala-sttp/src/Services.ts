import type { DefinitionBase } from '@skmtc/core/Definition'
import { Present } from '@skmtc/core/Nothing'
import type { IndexConstructorArgs } from '@skmtc/core/toIndexBase'
import { ScalaTrait } from '@skmtc/lang-scala/ScalaTrait'
import { CLIENT_NAME, ServicesBase, toServiceAccessorName } from './base.ts'
import type { Service } from './Service.ts'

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
 * It is an Index: the entry inserts the service of each tag into it.
 */
export class Services extends ServicesBase {
  // The comment above the declaration: Scala's definition reads it here.
  description: Present<ServicesSummary> = new Present(new ServicesSummary())
  /** The members that the trait has. */
  names: Set<string> = new Set()
  accessors: ServiceAccessor[] = []
  value: ScalaTrait

  constructor(args: IndexConstructorArgs) {
    super(args)

    // The trait reads the array when it renders: the services arrive later.
    this.value = new ScalaTrait({ selfType: new Present(CLIENT_NAME), members: this.accessors })
  }

  /**
   * Adds a service, and its member unless the trait has one of that name.
   * The member gets the service by the name the engine gave it: a model of
   * the same name gives the service a number (`PetsService2`).
   */
  override addDefinition(definition: DefinitionBase<Service>): void {
    super.addDefinition(definition)

    const { serviceName } = definition.value.params
    const name = toServiceAccessorName({ context: this.context, serviceName })

    if (!this.names.has(name)) {
      this.names.add(name)
      this.accessors.push(new ServiceAccessor({ name, serviceName: definition.identifier.name }))
    }
  }

  override toString(): string {
    return `${this.value}`
  }
}

/** What the trait is, for its comment. */
class ServicesSummary {
  toString(): string {
    return `One service for each tag of the API. A ${CLIENT_NAME} extends it.`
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

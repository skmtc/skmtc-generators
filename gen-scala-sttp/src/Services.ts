import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasOperation } from '@skmtc/core/OasOperation'
import { createTrait } from '@skmtc/lang-scala/createIdentifier'
import { defineAndRegister } from '@skmtc/lang-scala/register'
import { ScalaDoc } from '@skmtc/lang-scala/ScalaDoc'
import { ScalaSnippet } from '@skmtc/lang-scala/ScalaSnippet'
import { ScalaTrait } from '@skmtc/lang-scala/ScalaTrait'
import { toGeneratedPath } from '@skmtc/lang-scala/toGeneratedPath'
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
  doc: ScalaDoc = new ScalaDoc({ description: new ServicesSummary() })
  /** The members that the trait has. */
  names: Set<string> = new Set()
  accessors: ServiceAccessor[] = []
  value: ScalaTrait

  constructor({ context }: { context: GenerateContextType }) {
    super({ context })

    // The trait reads the array when it renders: the services arrive later.
    this.value = new ScalaTrait({ selfType: CLIENT_NAME, members: this.accessors })
  }

  /** The services of this run: found, or made on the first call. */
  static of(context: GenerateContextType): Services {
    const destinationPath = toGeneratedPath(context, SERVICES_PATH)

    const existing = context.findDefinition({ name: SERVICES_NAME, exportPath: destinationPath })

    return existing?.value instanceof Services ? existing.value : defineAndRegister(context, {
      identifier: createTrait(SERVICES_NAME),
      value: new Services({ context }),
      destinationPath,
    }).value
  }

  /** Adds the service of the operation's tag, unless the trait has its member. */
  add(operation: OasOperation): void {
    const name = toAccessorName(operation)

    if (!this.names.has(name)) {
      this.names.add(name)
      this.accessors.push(new ServiceAccessor({ name, serviceName: toServiceName(operation) }))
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

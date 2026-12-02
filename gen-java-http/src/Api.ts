import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasOperation } from '@skmtc/core/oas'
import { createClass } from '@skmtc/lang-java/createIdentifier'
import { JavaBlock } from '@skmtc/lang-java/JavaBlock'
import { JavaClassBody } from '@skmtc/lang-java/JavaClassBody'
import { JavaDoc } from '@skmtc/lang-java/JavaDoc'
import { JavaList } from '@skmtc/lang-java/JavaList'
import { JavaSnippet } from '@skmtc/lang-java/JavaSnippet'
import { defineAndRegister } from '@skmtc/lang-java/register'
import {
  API_NAME,
  API_PATH,
  CLIENT_NAME,
  CLIENT_TYPE,
  toAccessorName,
  toServiceName,
} from './base.ts'

/**
 * The services of the API: a class with one service for each tag, which a
 * caller makes from the hand-written client.
 *
 * ```java
 * /**
 *  * The services of the API: one for each tag.
 *  *\/
 * public class Api {
 *   private final PetsService pets;
 *
 *   public Api(ApiClient client) {
 *     this.pets = new PetsService(client);
 *   }
 *
 *   public PetsService pets() {
 *     return pets;
 *   }
 * }
 * ```
 *
 * Many operations share a tag, so this is an accumulator: the entry finds
 * or makes it, and gives it each operation. The first operation of a tag
 * adds the service.
 */
export class Api extends JavaSnippet {
  // The doc comment above the declaration: Java's definition reads it here.
  javadoc = new JavaDoc({ text: 'The services of the API: one for each tag.' })
  /** The class of each service, by its accessor. */
  services: Map<string, string> = new Map()
  fields: ServiceFields
  constructorValue: ApiConstructor
  accessors: ServiceAccessor[] = []
  body: JavaClassBody

  constructor({ context }: { context: GenerateContextType }) {
    super({ context })

    this.fields = new ServiceFields()
    this.constructorValue = new ApiConstructor()

    // The body reads `accessors` when it renders: the services arrive later.
    this.body = new JavaClassBody({
      members: [this.fields, this.constructorValue],
      methods: this.accessors,
    })
  }

  /**
   * Adds the service of the operation's tag, unless the class has it. Two
   * tags can give one accessor (`pet store` and `pet-store` both give
   * `petStore`), and the class can hold one of them only, so that stops
   * the run.
   */
  add(operation: OasOperation): void {
    const name = toAccessorName(operation)
    const serviceName = toServiceName(operation)
    const existing = this.services.get(name)

    if (existing !== undefined && existing !== serviceName) {
      throw new Error(
        `The tags of '${existing}' and '${serviceName}' both give the method '${name}' of ` +
          `${API_NAME}. Give one of the two tags another name: in the document, or with an ` +
          `overlay when the document is not yours.`,
      )
    }

    if (existing === undefined) {
      const service = { name, serviceName }

      this.services.set(name, serviceName)
      this.fields.items.push(new ServiceField(service))
      this.constructorValue.assignments.push(new ServiceAssignment(service))
      this.accessors.push(new ServiceAccessor(service))
    }
  }

  override toString(): string {
    return `${this.body}`
  }
}

/** One service of the class: its accessor and the name of its class. */
type ServiceEntry = {
  name: string
  serviceName: string
}

/** The fields of the class, one on each line. They arrive after the constructor. */
class ServiceFields {
  items: ServiceField[] = []

  toString(): string {
    return `${JavaList.toLines(this.items)}`
  }
}

/** The field of one service: `private final PetsService pets;`. */
class ServiceField {
  name: string
  serviceName: string

  constructor({ name, serviceName }: ServiceEntry) {
    this.name = name
    this.serviceName = serviceName
  }

  toString(): string {
    return `private final ${this.serviceName} ${this.name};`
  }
}

/**
 * The constructor of the class, which makes each service from the client.
 * The assignments arrive after its own constructor.
 *
 * ```java
 * public Api(ApiClient client) {
 *   this.pets = new PetsService(client);
 * }
 * ```
 */
class ApiConstructor {
  assignments: ServiceAssignment[] = []
  body: JavaBlock

  constructor() {
    this.body = new JavaBlock(this.assignments, { separator: '\n' })
  }

  toString(): string {
    return `public ${API_NAME}(${CLIENT_TYPE} ${CLIENT_NAME}) ${this.body}`
  }
}

/** The statement that makes one service: `this.pets = new PetsService(client);`. */
class ServiceAssignment {
  name: string
  serviceName: string

  constructor({ name, serviceName }: ServiceEntry) {
    this.name = name
    this.serviceName = serviceName
  }

  toString(): string {
    return `this.${this.name} = new ${this.serviceName}(${CLIENT_NAME});`
  }
}

/**
 * The method that gives one service:
 *
 * ```java
 * public PetsService pets() {
 *   return pets;
 * }
 * ```
 */
class ServiceAccessor {
  name: string
  serviceName: string
  body: JavaBlock

  constructor({ name, serviceName }: ServiceEntry) {
    this.name = name
    this.serviceName = serviceName
    this.body = new JavaBlock([`return ${name};`])
  }

  toString(): string {
    return `public ${this.serviceName} ${this.name}() ${this.body}`
  }
}

/** The services of this run: found, or made on the first call. */
export const toApi = (context: GenerateContextType): Api => {
  const existing = context.findDefinition({ name: API_NAME, exportPath: API_PATH })

  if (existing?.value instanceof Api) {
    return existing.value
  }

  return defineAndRegister(context, {
    identifier: createClass(API_NAME),
    value: new Api({ context }),
    destinationPath: API_PATH,
  }).value
}

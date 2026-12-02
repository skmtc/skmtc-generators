import type { OasOperation } from '@skmtc/core/OasOperation'
import { JavaClass } from '@skmtc/lang-java/JavaClass'
import { JavaConstructor } from '@skmtc/lang-java/JavaConstructor'
import { JavaDoc } from '@skmtc/lang-java/JavaDoc'
import { JavaField } from '@skmtc/lang-java/JavaField'
import { JavaList } from '@skmtc/lang-java/JavaList'
import { JavaMethod, JavaParameter } from '@skmtc/lang-java/JavaMethod'
import {
  JavaAssignment,
  JavaNew,
  JavaReturn,
} from '@skmtc/lang-java/JavaStatement'
import {
  API_DESCRIPTION,
  API_NAME,
  CLIENT_NAME,
  CLIENT_TYPE,
  ServiceTag,
} from './base.ts'

/**
 * The services of the API: a class with a method for each tag, which a
 * caller makes from the hand-written client.
 *
 * ```java
 * /**
 *  * The services of the API: one for each tag.
 *  *\/
 * public final class Api {
 *   private final ApiClient client;
 *
 *   public Api(ApiClient client) {
 *     this.client = client;
 *   }
 *
 *   public PetsService pets() {
 *     return new PetsService(client);
 *   }
 * }
 * ```
 *
 * Many operations share a tag, so this is an accumulator: the entry finds
 * or makes it, and gives it each operation.
 */
export class Api extends JavaClass {
  accessors: ServiceAccessors

  constructor() {
    const accessors = new ServiceAccessors()

    super({
      name: API_NAME,
      javadoc: new JavaDoc({ text: API_DESCRIPTION }),
      members: [
        new JavaField({ name: CLIENT_NAME, type: CLIENT_TYPE }),
        new JavaConstructor({
          name: API_NAME,
          parameters: [
            new JavaParameter({ name: CLIENT_NAME, type: CLIENT_TYPE }),
          ],
          statements: [
            new JavaAssignment({ field: CLIENT_NAME, value: CLIENT_NAME }),
          ],
        }),
        accessors,
      ],
    })

    this.accessors = accessors
  }

  /** Adds the method that gives the service of the operation's tag. A tag has one method. */
  add(operation: OasOperation): void {
    const tag = new ServiceTag(operation)

    this.accessors.byService.set(tag.serviceName, new ServiceAccessor(tag))
  }
}

/** The methods of `Api`, one for each service. They arrive after the class is made. */
class ServiceAccessors {
  byService: Map<string, ServiceAccessor> = new Map()

  toString(): string {
    return `${JavaList.toParagraphs(Array.from(this.byService.values()))}`
  }
}

/**
 * The method that gives one service:
 *
 * ```java
 * public PetsService pets() {
 *   return new PetsService(client);
 * }
 * ```
 */
class ServiceAccessor extends JavaMethod {
  constructor({ accessorName, serviceName }: ServiceTag) {
    super({
      name: accessorName,
      returnType: serviceName,
      statements: [
        new JavaReturn(
          new JavaNew({ type: serviceName, arguments: [CLIENT_NAME] }),
        ),
      ],
    })
  }
}

import { List } from '@skmtc/core/List'
import { nothing, Present } from '@skmtc/core/Nothing'
import type { IndexConstructorArgs } from '@skmtc/core/toIndexBase'
import { JavaClass } from '@skmtc/lang-java/JavaClass'
import { JavaConstructor } from '@skmtc/lang-java/JavaConstructor'
import { JavaDoc } from '@skmtc/lang-java/JavaDoc'
import { JavaField } from '@skmtc/lang-java/JavaField'
import { JavaMethod, JavaParameter } from '@skmtc/lang-java/JavaMethod'
import {
  JavaAssignment,
  JavaNew,
  JavaReturn,
} from '@skmtc/lang-java/JavaStatement'
import {
  API_DESCRIPTION,
  ApiBase,
  CLIENT_NAME,
  CLIENT_TYPE,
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
 * It is an Index: the entry inserts the service of each tag into it, and
 * adds the method that gives it.
 */
export class Api extends ApiBase {
  /** The services that the class has a method for. */
  serviceNames: Set<string> = new Set()
  accessors: ServiceAccessor[] = []
  declaration: JavaClass

  constructor(args: IndexConstructorArgs) {
    super(args)

    const { name } = this.settings.identifier

    this.declaration = new JavaClass({
      name,
      javadoc: new Present(
        new JavaDoc({ text: new Present(API_DESCRIPTION), returns: nothing }),
      ),
      members: [
        new JavaField({ name: CLIENT_NAME, type: CLIENT_TYPE }),
        new JavaConstructor({
          name,
          parameters: [
            new JavaParameter({ name: CLIENT_NAME, type: CLIENT_TYPE }),
          ],
          statements: [
            new JavaAssignment({ field: CLIENT_NAME, value: CLIENT_NAME }),
          ],
        }),
        // The class reads this list when it renders: the services arrive
        // after this constructor.
        new List(this.accessors, '\n\n'),
      ],
    })
  }

  /**
   * Adds the method that gives a service, unless the class has one for that
   * service. The tags `DNSSEC` and `DNS SEC` both give `DNSSECService`: the
   * method is that of the first one that the run generates (`dnssec`).
   */
  addAccessor(args: ServiceAccessorArgs): void {
    if (!this.serviceNames.has(args.serviceName)) {
      this.serviceNames.add(args.serviceName)
      this.accessors.push(new ServiceAccessor(args))
    }
  }

  override toString(): string {
    return `${this.declaration}`
  }
}

/** One service, and the method that gives it. */
type ServiceAccessorArgs = {
  /** The method: `pets`. */
  accessorName: string
  /** The class of the service, by its name in the run: `PetsService`. */
  serviceName: string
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
  constructor({ accessorName, serviceName }: ServiceAccessorArgs) {
    super({
      name: accessorName,
      javadoc: nothing,
      returnType: new Present(serviceName),
      statements: [
        new JavaReturn(
          new JavaNew({ type: serviceName, arguments: [CLIENT_NAME] }),
        ),
      ],
    })
  }
}

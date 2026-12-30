import { List } from '@skmtc/core/List'
import { Maybe, nothing, Present } from '@skmtc/core/Nothing'
import type { IndexConstructorArgs } from '@skmtc/core/toIndexBase'
import { JavaClass } from '@skmtc/lang-java/JavaClass'
import { JavaConstructor } from '@skmtc/lang-java/JavaConstructor'
import { JavaDoc } from '@skmtc/lang-java/JavaDoc'
import { JavaField } from '@skmtc/lang-java/JavaField'
import { JavaParameter } from '@skmtc/lang-java/JavaMethod'
import { JavaAssignment } from '@skmtc/lang-java/JavaStatement'
import { ServiceAccessor } from './Api.ts'
import {
  CLIENT_NAME,
  CLIENT_TYPE,
  ServiceBase,
  type ServiceParams,
  ServiceTag,
  toServiceAccessorName,
} from './base.ts'

/**
 * The service of one tag: a class with one method for each of its
 * operations.
 *
 * ```java
 * /**
 *  * Everything about your pets.
 *  *\/
 * public final class PetsService {
 *   private final ApiClient client;
 *
 *   public PetsService(ApiClient client) {
 *     this.client = client;
 *   }
 *
 *   public List<Pet> getApiPets(…) { … }
 * }
 * ```
 *
 * The class holds the hand-written `ApiClient`, which sends each request.
 */
export class Service extends ServiceBase {
  declaration: JavaClass
  /** The method of `Api` that gives the service. */
  accessor: ServiceAccessor

  constructor(args: IndexConstructorArgs<ServiceParams>) {
    super(args)

    const { name } = this.settings.identifier

    this.accessor = new ServiceAccessor({
      accessorName: toServiceAccessorName({
        context: this.context,
        serviceName: args.params.serviceName,
      }),
      serviceName: name,
    })

    this.declaration = new JavaClass({
      name,
      javadoc: new Present(
        new JavaDoc({ text: new TagDescription(args).text, returns: nothing }),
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
        // The class reads this list when it renders: the methods arrive
        // after this constructor.
        new List(this.definitions, '\n\n'),
      ],
    })
  }

  override toString(): string {
    return `${this.declaration}`
  }
}

/** What the document says about the tag of a service. */
class TagDescription {
  text: Maybe<string>

  constructor({ context, params }: IndexConstructorArgs<ServiceParams>) {
    this.text = Maybe.fromUndefined(
      context.document.value.tags.find(({ name }) =>
        new ServiceTag(name).serviceName === params.serviceName
      ),
    ).map(({ description }) => description)
  }
}

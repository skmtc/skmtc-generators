import { Maybe } from '@skmtc/core/Nothing'
import type { OasOperationIndexConstructorArgs } from '@skmtc/core/toOasOperationIndexBase'
import { JavaClass } from '@skmtc/lang-java/JavaClass'
import { JavaConstructor } from '@skmtc/lang-java/JavaConstructor'
import { JavaDoc } from '@skmtc/lang-java/JavaDoc'
import { JavaField } from '@skmtc/lang-java/JavaField'
import { JavaParameter } from '@skmtc/lang-java/JavaMethod'
import { JavaAssignment } from '@skmtc/lang-java/JavaStatement'
import { toNestedTypes } from '@skmtc/lang-java/register'
import { CLIENT_NAME, CLIENT_TYPE, ServiceBase, ServiceTag } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'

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
 * After its methods it declares the nested types of its file: the inline
 * bodies, responses and enums of its operations.
 */
export class Service extends ServiceBase {
  declaration: JavaClass

  constructor(args: OasOperationIndexConstructorArgs<EnrichmentSchema>) {
    super(args)

    const { context, operation } = args
    const { name } = this.settings.identifier

    this.declaration = new JavaClass({
      name,
      javadoc: new JavaDoc({ text: new TagDescription(args).text }),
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
        // The class reads these two lists when it renders: the methods
        // and the nested types arrive after this constructor.
        this.definitions,
        toNestedTypes(context, new ServiceTag(operation).servicePath),
      ],
    })
  }

  override toString(): string {
    return `${this.declaration}`
  }
}

/** What the document says about the tag of an operation. */
class TagDescription {
  text: Maybe<string>

  constructor(
    { context, operation }: OasOperationIndexConstructorArgs<EnrichmentSchema>,
  ) {
    const { tag } = new ServiceTag(operation)
    const document = context.document.type === 'oas'
      ? context.document.value
      : undefined

    this.text = Maybe.fromUndefined(document?.tags?.find(({ name }) => name === tag)?.description)
  }
}

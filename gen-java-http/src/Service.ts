import type { OasOperationIndexConstructorArgs } from '@skmtc/core'
import { JavaClassBody } from '@skmtc/lang-java/JavaClassBody'
import { JavaDoc } from '@skmtc/lang-java/JavaDoc'
import { JavaMethod, JavaParameter } from '@skmtc/lang-java/JavaMethod'
import { toJavaOasOperationIndexBase } from '@skmtc/lang-java/toJavaOasOperationIndexBase'
import denoJson from '../deno.json' with { type: 'json' }
import { CLIENT_NAME, CLIENT_TYPE, toServiceName, toServicePath, toTag } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'

const ServiceBase = toJavaOasOperationIndexBase<EnrichmentSchema>({
  id: denoJson.name,
  toIdentifierName: ({ operation }) => toServiceName(operation),
  toIdentifierType: () => ({ type: 'class' }),
  toExportPath: ({ operation }) => toServicePath(operation),
})

/**
 * The service of one tag: a class with one method for each of its
 * operations.
 *
 * ```java
 * /**
 *  * Everything about your pets.
 *  *\/
 * public class PetsService {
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
  // The doc comment above the declaration: Java's definition reads it here.
  javadoc: JavaDoc
  value: JavaClassBody

  constructor(args: OasOperationIndexConstructorArgs<EnrichmentSchema>) {
    super(args)

    const { context, operation } = args

    const document = context.document.type === 'oas' ? context.document.value : undefined

    this.javadoc = new JavaDoc({
      text: document?.tags?.find((tag) => tag.name === toTag(operation))?.description,
    })

    // The body reads `definitions` when it renders: the methods arrive
    // after this constructor.
    this.value = new JavaClassBody({
      members: [new ClientField(), new ServiceConstructor(this.settings.identifier.name)],
      methods: this.definitions,
    })
  }

  override toString(): string {
    return `${this.value}`
  }
}

/** The field of a service that holds the client: `private final ApiClient client;`. */
class ClientField {
  toString(): string {
    return `private final ${CLIENT_TYPE} ${CLIENT_NAME};`
  }
}

/**
 * The constructor of a service, which takes the client.
 *
 * ```java
 * public PetsService(ApiClient client) {
 *   this.client = client;
 * }
 * ```
 */
class ServiceConstructor {
  name: string
  value: JavaMethod

  constructor(name: string) {
    this.name = name

    this.value = new JavaMethod({
      parameters: [new JavaParameter({ name: CLIENT_NAME, type: CLIENT_TYPE })],
      statements: [`this.${CLIENT_NAME} = ${CLIENT_NAME};`],
    })
  }

  toString(): string {
    return `public ${this.name}${this.value}`
  }
}

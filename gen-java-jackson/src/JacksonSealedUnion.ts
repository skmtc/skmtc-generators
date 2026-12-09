import type { GenerateContextType } from '@skmtc/core/generate'
import type { Maybe } from '@skmtc/core/Nothing'
import type { JavaBlockItem } from '@skmtc/lang-java/JavaBlock'
import { JavaDoc } from '@skmtc/lang-java/JavaDoc'
import { JavaRecord } from '@skmtc/lang-java/JavaRecord'
import { JavaSealedInterface } from '@skmtc/lang-java/JavaSealedInterface'
import { JavaMember } from '@skmtc/lang-java/JavaTypeName'
import { UNKNOWN_NAME } from './base.ts'
import {
  JacksonIgnoreUnknown,
  JacksonSubTypes,
  JacksonTypeInfo,
} from './JacksonAnnotations.ts'
import { JacksonRef } from './JacksonRef.ts'
import type { SealedUnion, SealedVariant } from './SealedUnions.ts'

type JacksonSealedUnionArgs = {
  context: GenerateContextType
  destinationPath: string
  /** The name of the interface. */
  name: string
  description: Maybe<string>
  /** The nested types of the file, which the interface renders in its body. */
  nestedTypes: JavaBlockItem
  sealed: SealedUnion
}

/**
 * A `oneOf` whose discriminator picks each member: a sealed interface
 * that the record of each member implements.
 *
 * ```java
 * @JsonTypeInfo(use = JsonTypeInfo.Id.NAME, property = "kind", defaultImpl = Pet.Unknown.class)
 * @JsonSubTypes({@JsonSubTypes.Type(value = Cat.class, name = "cat"), @JsonSubTypes.Type(value = Dog.class, name = "dog")})
 * public sealed interface Pet permits Cat, Dog, Pet.Unknown {
 *   @JsonIgnoreProperties(ignoreUnknown = true)
 *   public record Unknown() implements Pet {}
 * }
 * ```
 *
 * Jackson reads the discriminator and makes the record of its value, and
 * writes the discriminator of a record from its `@JsonTypeName`. A value
 * of the discriminator that the interface has no type for is read as
 * `Unknown`, so a member that the API adds later does not stop the read.
 */
export class JacksonSealedUnion extends JavaSealedInterface {
  constructor(
    { context, destinationPath, name, description, nestedTypes, sealed }:
      JacksonSealedUnionArgs,
  ) {
    const unknown = new JavaMember({ owner: name, name: UNKNOWN_NAME })

    const variants = sealed.variants.map((variant) =>
      new JacksonVariant({ context, destinationPath, variant })
    )

    super({
      name,
      javadoc: new JavaDoc({ text: description }),
      annotations: [
        new JacksonTypeInfo({
          context,
          destinationPath,
          property: sealed.key,
          defaultType: unknown,
        }),
        new JacksonSubTypes({ context, destinationPath, variants }),
      ],
      permits: [...variants.map(({ type }) => type), unknown],
      members: [
        new JavaRecord({
          name: UNKNOWN_NAME,
          annotations: [new JacksonIgnoreUnknown({ context, destinationPath })],
          components: [],
          interfaces: [name],
        }),
        nestedTypes,
      ],
    })
  }
}

type JacksonVariantArgs = {
  context: GenerateContextType
  destinationPath: string
  variant: SealedVariant
}

/** One member of a sealed union: the name of its model, and its value of the discriminator. */
class JacksonVariant {
  type: JacksonRef
  value: string

  constructor({ context, destinationPath, variant }: JacksonVariantArgs) {
    this.type = new JacksonRef({ context, destinationPath, ref: variant.ref })
    this.value = variant.value
  }
}

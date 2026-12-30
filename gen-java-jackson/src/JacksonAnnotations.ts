import { List } from '@skmtc/core/List'
import { nothing, Present } from '@skmtc/core/Nothing'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { Stringable } from '@skmtc/core/Stringable'
import {
  JavaAnnotation,
  JavaElementArray,
  JavaElementValue,
} from '@skmtc/lang-java/JavaAnnotation'
import { JavaStringLiteral } from '@skmtc/lang-java/JavaStringLiteral'
import { JavaMember, JavaTypeName } from '@skmtc/lang-java/JavaTypeName'
import {
  JSON_ANY_GETTER,
  JSON_ANY_SETTER,
  JSON_CREATOR,
  JSON_ENUM_DEFAULT_VALUE,
  JSON_IGNORE_PROPERTIES,
  JSON_INCLUDE,
  JSON_PROPERTY,
  JSON_SUB_TYPES,
  JSON_TYPE_INFO,
  JSON_TYPE_NAME,
  JSON_VALUE,
} from './lib.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type AnnotationArgs = {
  context: GenerateContextType
  /** The file that writes the annotation, which imports its type. */
  destinationPath: WorkspacePath
}

/**
 * The name on the wire of a property, or of a constant of an enum:
 * `@JsonProperty("shipTo")`.
 */
export class JacksonProperty extends JavaAnnotation {
  constructor(
    { context, destinationPath, key }: AnnotationArgs & { key: string },
  ) {
    super({
      name: new JavaTypeName({
        context,
        destinationPath,
        qualifiedName: JSON_PROPERTY,
      }),
      arguments: new Present(new JavaStringLiteral(key)),
    })
  }
}

/**
 * A record that leaves a component that is `null` out of the JSON it
 * writes: `@JsonInclude(JsonInclude.Include.NON_NULL)`. `null` is the
 * absent value.
 */
export class JacksonOmitNull extends JavaAnnotation {
  constructor({ context, destinationPath }: AnnotationArgs) {
    const jsonInclude = new JavaTypeName({
      context,
      destinationPath,
      qualifiedName: JSON_INCLUDE,
    })

    super({
      name: jsonInclude,
      arguments: new Present(
        new JavaMember({ owner: jsonInclude, name: 'Include.NON_NULL' }),
      ),
    })
  }
}

/**
 * A record that reads an object with a key it has no component for:
 * `@JsonIgnoreProperties(ignoreUnknown = true)`. Without it, Jackson
 * fails on a property that the API adds later.
 */
export class JacksonIgnoreUnknown extends JavaAnnotation {
  constructor({ context, destinationPath }: AnnotationArgs) {
    super({
      name: new JavaTypeName({
        context,
        destinationPath,
        qualifiedName: JSON_IGNORE_PROPERTIES,
      }),
      arguments: new Present(
        new JavaElementValue({ name: 'ignoreUnknown', value: true }),
      ),
    })
  }
}

/** The one component that is the whole JSON of its record: `@JsonValue`. */
export class JacksonValue extends JavaAnnotation {
  constructor({ context, destinationPath }: AnnotationArgs) {
    super({
      name: new JavaTypeName({
        context,
        destinationPath,
        qualifiedName: JSON_VALUE,
      }),
      arguments: nothing,
    })
  }
}

/**
 * A constructor that takes the whole JSON of its type as its one
 * argument, and not an object with a key for it:
 * `@JsonCreator(mode = JsonCreator.Mode.DELEGATING)`.
 */
export class JacksonDelegatingCreator extends JavaAnnotation {
  constructor({ context, destinationPath }: AnnotationArgs) {
    const jsonCreator = new JavaTypeName({
      context,
      destinationPath,
      qualifiedName: JSON_CREATOR,
    })

    super({
      name: jsonCreator,
      arguments: new Present(
        new JavaElementValue({
          name: 'mode',
          value: new JavaMember({
            owner: jsonCreator,
            name: 'Mode.DELEGATING',
          }),
        }),
      ),
    })
  }
}

/**
 * The constant that Jackson reads a value into when the enum does not
 * know it: `@JsonEnumDefaultValue`.
 */
export class JacksonEnumDefault extends JavaAnnotation {
  constructor({ context, destinationPath }: AnnotationArgs) {
    super({
      name: new JavaTypeName({
        context,
        destinationPath,
        qualifiedName: JSON_ENUM_DEFAULT_VALUE,
      }),
      arguments: nothing,
    })
  }
}

/**
 * A component that is written also when it is `null`:
 * `@JsonInclude(JsonInclude.Include.ALWAYS)`. It is on each property
 * that is required and nullable, and replaces the rule of the record for
 * that component.
 */
export class JacksonAlwaysInclude extends JavaAnnotation {
  constructor({ context, destinationPath }: AnnotationArgs) {
    const jsonInclude = new JavaTypeName({
      context,
      destinationPath,
      qualifiedName: JSON_INCLUDE,
    })

    super({
      name: jsonInclude,
      arguments: new Present(
        new JavaMember({ owner: jsonInclude, name: 'Include.ALWAYS' }),
      ),
    })
  }
}

/** The map that gets each key the record has no component for: `@JsonAnySetter`. */
export class JacksonAnySetter extends JavaAnnotation {
  constructor({ context, destinationPath }: AnnotationArgs) {
    super({
      name: new JavaTypeName({
        context,
        destinationPath,
        qualifiedName: JSON_ANY_SETTER,
      }),
      arguments: nothing,
    })
  }
}

/** The map whose entries are written as properties of the object: `@JsonAnyGetter`. */
export class JacksonAnyGetter extends JavaAnnotation {
  constructor({ context, destinationPath }: AnnotationArgs) {
    super({
      name: new JavaTypeName({
        context,
        destinationPath,
        qualifiedName: JSON_ANY_GETTER,
      }),
      arguments: nothing,
    })
  }
}

/**
 * The value of the discriminator that says the JSON is this record:
 * `@JsonTypeName("cat")`. Jackson writes it for the record, and reads
 * the record for it.
 */
export class JacksonTypeName extends JavaAnnotation {
  constructor(
    { context, destinationPath, value }: AnnotationArgs & { value: string },
  ) {
    super({
      name: new JavaTypeName({
        context,
        destinationPath,
        qualifiedName: JSON_TYPE_NAME,
      }),
      arguments: new Present(new JavaStringLiteral(value)),
    })
  }
}

type JacksonTypeInfoArgs = AnnotationArgs & {
  /** The property that is the discriminator: `kind`. */
  property: string
  /** The type that Jackson reads a value into when it does not know the discriminator. */
  defaultType: Stringable
}

/**
 * A sealed interface whose JSON names its type in a property:
 *
 * ```java
 * @JsonTypeInfo(use = JsonTypeInfo.Id.NAME, property = "kind", defaultImpl = Pet.Unknown.class)
 * ```
 */
export class JacksonTypeInfo extends JavaAnnotation {
  constructor(
    { context, destinationPath, property, defaultType }: JacksonTypeInfoArgs,
  ) {
    const jsonTypeInfo = new JavaTypeName({
      context,
      destinationPath,
      qualifiedName: JSON_TYPE_INFO,
    })

    super({
      name: jsonTypeInfo,
      arguments: new Present(
        new List([
          new JavaElementValue({
            name: 'use',
            value: new JavaMember({ owner: jsonTypeInfo, name: 'Id.NAME' }),
          }),
          new JavaElementValue({
            name: 'property',
            value: new JavaStringLiteral(property),
          }),
          new JavaElementValue({
            name: 'defaultImpl',
            value: new JavaMember({ owner: defaultType, name: 'class' }),
          }),
        ]),
      ),
    })
  }
}

type JacksonSubTypesArgs = AnnotationArgs & {
  /** The types that implement the interface, with the value of the discriminator of each. */
  variants: { type: Stringable; value: string }[]
}

/**
 * The types of a sealed interface, with the value of the discriminator
 * of each:
 *
 * ```java
 * @JsonSubTypes({@JsonSubTypes.Type(value = Cat.class, name = "cat")})
 * ```
 */
export class JacksonSubTypes extends JavaAnnotation {
  constructor({ context, destinationPath, variants }: JacksonSubTypesArgs) {
    const jsonSubTypes = new JavaTypeName({
      context,
      destinationPath,
      qualifiedName: JSON_SUB_TYPES,
    })

    super({
      name: jsonSubTypes,
      arguments: new Present(
        new JavaElementArray(
          variants.map(({ type, value }) =>
            new JavaAnnotation({
              name: new JavaMember({ owner: jsonSubTypes, name: 'Type' }),
              arguments: new Present(
                new List([
                  new JavaElementValue({
                    name: 'value',
                    value: new JavaMember({ owner: type, name: 'class' }),
                  }),
                  new JavaElementValue({
                    name: 'name',
                    value: new JavaStringLiteral(value),
                  }),
                ]),
              ),
            })
          ),
        ),
      ),
    })
  }
}

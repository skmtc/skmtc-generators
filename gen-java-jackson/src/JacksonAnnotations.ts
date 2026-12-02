import type { GenerateContextType } from '@skmtc/core/generate'
import {
  JavaAnnotation,
  JavaElementValue,
} from '@skmtc/lang-java/JavaAnnotation'
import { JavaStringLiteral } from '@skmtc/lang-java/JavaStringLiteral'
import { JavaMember, JavaTypeName } from '@skmtc/lang-java/JavaTypeName'
import {
  JSON_CREATOR,
  JSON_ENUM_DEFAULT_VALUE,
  JSON_IGNORE_PROPERTIES,
  JSON_INCLUDE,
  JSON_PROPERTY,
  JSON_VALUE,
} from './lib.ts'

type AnnotationArgs = {
  context: GenerateContextType
  /** The file that writes the annotation, which imports its type. */
  destinationPath: string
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
      arguments: new JavaStringLiteral(key),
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
      arguments: new JavaMember({
        owner: jsonInclude,
        name: 'Include.NON_NULL',
      }),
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
      arguments: new JavaElementValue({ name: 'ignoreUnknown', value: true }),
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
      arguments: new JavaElementValue({
        name: 'mode',
        value: new JavaMember({ owner: jsonCreator, name: 'Mode.DELEGATING' }),
      }),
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
    })
  }
}

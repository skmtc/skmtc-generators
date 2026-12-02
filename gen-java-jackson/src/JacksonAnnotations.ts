import type { GenerateContextType } from '@skmtc/core/generate'
import { JavaSnippet } from '@skmtc/lang-java/JavaSnippet'
import { JavaTypeName } from '@skmtc/lang-java/JavaTypeName'
import { toStringLiteral } from '@skmtc/lang-java/toStringLiteral'
import {
  JSON_CREATOR,
  JSON_IGNORE_PROPERTIES,
  JSON_INCLUDE,
  JSON_PROPERTY,
  JSON_VALUE,
} from './lib.ts'

type AnnotationArgs = {
  context: GenerateContextType
  destinationPath: string
}

/** The key of a property on the wire: `@JsonProperty("shipTo")`. */
export class JacksonProperty extends JavaSnippet {
  jsonProperty: JavaTypeName
  key: string

  constructor({ context, destinationPath, key }: AnnotationArgs & { key: string }) {
    super({ context })

    this.jsonProperty = new JavaTypeName({ context, destinationPath, qualifiedName: JSON_PROPERTY })
    this.key = key
  }

  override toString(): string {
    return `@${this.jsonProperty}(${toStringLiteral(this.key)})`
  }
}

/**
 * A property that can be absent: Jackson leaves it out of the JSON when
 * it is `null`. A property with no such annotation is written as `null`.
 */
export class JacksonOmitNull extends JavaSnippet {
  jsonInclude: JavaTypeName

  constructor({ context, destinationPath }: AnnotationArgs) {
    super({ context })

    this.jsonInclude = new JavaTypeName({ context, destinationPath, qualifiedName: JSON_INCLUDE })
  }

  override toString(): string {
    return `@${this.jsonInclude}(${this.jsonInclude}.Include.NON_NULL)`
  }
}

/**
 * A record that reads an object with a key it has no component for.
 * Without it, Jackson fails on a property that the API adds later.
 */
export class JacksonIgnoreUnknown extends JavaSnippet {
  jsonIgnoreProperties: JavaTypeName

  constructor({ context, destinationPath }: AnnotationArgs) {
    super({ context })

    this.jsonIgnoreProperties = new JavaTypeName({
      context,
      destinationPath,
      qualifiedName: JSON_IGNORE_PROPERTIES,
    })
  }

  override toString(): string {
    return `@${this.jsonIgnoreProperties}(ignoreUnknown = true)`
  }
}

/** The one member that is the whole JSON of its type: `@JsonValue`. */
export class JacksonValue extends JavaSnippet {
  jsonValue: JavaTypeName

  constructor({ context, destinationPath }: AnnotationArgs) {
    super({ context })

    this.jsonValue = new JavaTypeName({ context, destinationPath, qualifiedName: JSON_VALUE })
  }

  override toString(): string {
    return `@${this.jsonValue}`
  }
}

/**
 * A constructor that takes the whole JSON of its type as its one
 * argument, and not an object with a key for it.
 */
export class JacksonDelegatingCreator extends JavaSnippet {
  jsonCreator: JavaTypeName

  constructor({ context, destinationPath }: AnnotationArgs) {
    super({ context })

    this.jsonCreator = new JavaTypeName({ context, destinationPath, qualifiedName: JSON_CREATOR })
  }

  override toString(): string {
    return `@${this.jsonCreator}(mode = ${this.jsonCreator}.Mode.DELEGATING)`
  }
}

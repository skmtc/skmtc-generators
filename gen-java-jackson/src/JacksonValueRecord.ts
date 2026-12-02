import type { Stringable } from '@skmtc/core/dsl'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import { JavaAnnotations } from '@skmtc/lang-java/JavaAnnotation'
import { JavaDoc } from '@skmtc/lang-java/JavaDoc'
import { JavaComponent, JavaRecord } from '@skmtc/lang-java/JavaRecord'
import { JavaSnippet } from '@skmtc/lang-java/JavaSnippet'
import { VALUE_NAME } from './base.ts'
import { JacksonDelegatingCreator, JacksonValue } from './JacksonAnnotations.ts'

type JacksonValueRecordArgs = {
  context: GenerateContextType
  destinationPath: string
  generatorKey: GeneratorKey
  /** The name of the record that the declaration declares. */
  typeName: string
  /** The Java type of the schema, as a type position writes it. */
  type: Stringable
  description: string | undefined
}

/**
 * A model that is not an object with properties and not an enum, as its
 * record is declared: what follows `public record Tags`.
 *
 * ```java
 * (
 *   @JsonValue List<String> value
 * ) {
 *   @JsonCreator(mode = JsonCreator.Mode.DELEGATING)
 *   public Tags {}
 * }
 * ```
 *
 * Java has no alias, so the model is a type of its own with the one
 * component `value`. Jackson reads and writes the record as the JSON of
 * that component: `["a", "b"]`, and not `{"value": ["a", "b"]}`.
 */
export class JacksonValueRecord extends JavaSnippet {
  javadoc: JavaDoc
  annotations: JavaAnnotations
  value: JavaRecord

  constructor(
    { context, destinationPath, generatorKey, typeName, type, description }: JacksonValueRecordArgs,
  ) {
    super({ context, generatorKey })

    this.javadoc = new JavaDoc({ text: description })
    this.annotations = JavaAnnotations.toLines([])

    this.value = new JavaRecord({
      components: [
        new JavaComponent({
          name: VALUE_NAME,
          type,
          annotations: [new JacksonValue({ context, destinationPath })],
        }),
      ],
      members: [
        new JacksonCanonicalConstructor({ context, destinationPath, typeName }),
      ],
    })
  }

  override toString(): string {
    return `${this.value}`
  }
}

type JacksonCanonicalConstructorArgs = {
  context: GenerateContextType
  destinationPath: string
  typeName: string
}

/**
 * The constructor of a value record, which Jackson gives the whole JSON
 * of the record. It is the compact form: it has no parameters and no
 * statements of its own.
 */
class JacksonCanonicalConstructor extends JavaSnippet {
  creator: JacksonDelegatingCreator
  typeName: string

  constructor({ context, destinationPath, typeName }: JacksonCanonicalConstructorArgs) {
    super({ context })

    this.creator = new JacksonDelegatingCreator({ context, destinationPath })
    this.typeName = typeName
  }

  override toString(): string {
    return `${this.creator}
public ${this.typeName} {}`
  }
}

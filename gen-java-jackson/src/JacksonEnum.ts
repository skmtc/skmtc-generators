import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import { JavaAnnotations } from '@skmtc/lang-java/JavaAnnotation'
import { JavaBlock } from '@skmtc/lang-java/JavaBlock'
import { JavaDoc } from '@skmtc/lang-java/JavaDoc'
import { JavaEnum, JavaEnumConstant } from '@skmtc/lang-java/JavaEnum'
import { JavaNameScope } from '@skmtc/lang-java/JavaNameScope'
import { JavaSnippet } from '@skmtc/lang-java/JavaSnippet'
import { toStringLiteral } from '@skmtc/lang-java/toStringLiteral'
import { toConstantName, VALUE_NAME } from './base.ts'
import { JacksonValue } from './JacksonAnnotations.ts'

type JacksonEnumArgs = {
  context: GenerateContextType
  destinationPath: string
  generatorKey: GeneratorKey
  /** The name of the enum that the declaration declares. */
  typeName: string
  values: string[]
  description: string | undefined
}

/**
 * A string with an enum, as its enum is declared: what follows
 * `public enum OrderStatus `.
 *
 * ```java
 * {
 *   PENDING("pending"),
 *   SHIPPED("shipped");
 *
 *   private final String value;
 *
 *   OrderStatus(String value) {
 *     this.value = value;
 *   }
 *
 *   @JsonValue
 *   public String value() {
 *     return value;
 *   }
 * }
 * ```
 *
 * Jackson writes a constant as its `value`, and reads one from it.
 */
export class JacksonEnum extends JavaSnippet {
  javadoc: JavaDoc
  annotations: JavaAnnotations
  value: JavaEnum

  constructor(
    { context, destinationPath, generatorKey, typeName, values, description }: JacksonEnumArgs,
  ) {
    super({ context, generatorKey })

    this.javadoc = new JavaDoc({ text: description })
    this.annotations = JavaAnnotations.toLines([])

    // Two values can give one name: `+1` and `-1`.
    const names = new JavaNameScope()

    this.value = new JavaEnum({
      constants: values.map((value) =>
        new JavaEnumConstant({
          name: names.claim(toConstantName(value)),
          arguments: toStringLiteral(value),
        })
      ),
      members: [
        new JacksonEnumField(),
        new JacksonEnumConstructor({ typeName }),
        new JacksonEnumAccessor({ context, destinationPath }),
      ],
    })
  }

  override toString(): string {
    return `${this.value}`
  }
}

/** The field of an enum that holds the value on the wire. */
class JacksonEnumField {
  toString(): string {
    return `private final String ${VALUE_NAME};`
  }
}

/** The constructor of an enum, which gives each constant its value. */
class JacksonEnumConstructor {
  typeName: string
  body: JavaBlock

  constructor({ typeName }: { typeName: string }) {
    this.typeName = typeName
    this.body = new JavaBlock([`this.${VALUE_NAME} = ${VALUE_NAME};`])
  }

  toString(): string {
    return `${this.typeName}(String ${VALUE_NAME}) ${this.body}`
  }
}

type JacksonEnumAccessorArgs = {
  context: GenerateContextType
  destinationPath: string
}

/** The method that gives the value of a constant on the wire, which Jackson writes and reads. */
class JacksonEnumAccessor extends JavaSnippet {
  jsonValue: JacksonValue
  body: JavaBlock

  constructor({ context, destinationPath }: JacksonEnumAccessorArgs) {
    super({ context })

    this.jsonValue = new JacksonValue({ context, destinationPath })
    this.body = new JavaBlock([`return ${VALUE_NAME};`])
  }

  override toString(): string {
    return `${this.jsonValue}
public String ${VALUE_NAME}() ${this.body}`
  }
}

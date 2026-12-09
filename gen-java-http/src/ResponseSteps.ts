import type { GenerateContextType } from '@skmtc/core/generate'
import type { Maybe } from '@skmtc/core/Nothing'
import type { SchemaType } from '@skmtc/core/TypeSystem'
import { type JacksonType, toJacksonValue } from '@skmtc/gen-java-jackson'
import { VOID } from '@skmtc/lang-java/JavaMethod'
import { JavaSnippet } from '@skmtc/lang-java/JavaSnippet'
import { JavaTypeName } from '@skmtc/lang-java/JavaTypeName'
import {
  CLIENT_NAME,
  REQUEST_NAME,
  RETURN_DESCRIPTION,
  toResponseTypeName,
  TYPE_REFERENCE,
} from './base.ts'

type ResponseDecodeArgs = {
  context: GenerateContextType
  destinationPath: string
  /** The name of the method, which an inline response takes its name from. */
  methodName: string
  schema: SchemaType
  /** What the document says about the response. */
  description: Maybe<string>
}

/**
 * The last statement of a method whose response has a body: the request
 * is sent, and the JSON of the response is read into the type of the
 * response.
 *
 * ```java
 * return client.send(request, new TypeReference<List<Pet>>() {});
 * ```
 *
 * `type` is the type that gen-java-jackson writes for the schema, so a
 * `$ref` is the name of its model. It is the return type of the method
 * too.
 */
export class ResponseDecode extends JavaSnippet {
  type: JacksonType
  typeReference: JavaTypeName
  /** What the method returns, for its doc comment. */
  description: string

  constructor(
    { context, destinationPath, methodName, schema, description }:
      ResponseDecodeArgs,
  ) {
    super({ context })

    this.type = toJacksonValue({
      context,
      destinationPath,
      schema,
      inlineName: toResponseTypeName(methodName),
    })

    this.typeReference = new JavaTypeName({
      context,
      destinationPath,
      qualifiedName: TYPE_REFERENCE,
    })

    this.description = description.valueOr(RETURN_DESCRIPTION)
  }

  override toString(): string {
    return `return ${CLIENT_NAME}.send(${REQUEST_NAME}, new ${this.typeReference}<${this.type}>() {});`
  }
}

/**
 * The last statement of a method whose response has no body: the request
 * is sent, and nothing is read. The method returns nothing.
 *
 * ```java
 * client.send(request);
 * ```
 */
export class ResponseDiscard {
  type = VOID
  /** A method that returns nothing says nothing about what it returns. */
  description = undefined

  toString(): string {
    return `${CLIENT_NAME}.send(${REQUEST_NAME});`
  }
}

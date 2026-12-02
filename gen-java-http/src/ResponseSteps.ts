import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasRef, OasSchema } from '@skmtc/core/oas'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { toJacksonType } from '@skmtc/gen-java-jackson'
import { VOID } from '@skmtc/lang-java/JavaMethod'
import { JavaSnippet } from '@skmtc/lang-java/JavaSnippet'
import { JavaTypeName } from '@skmtc/lang-java/JavaTypeName'
import { CLIENT_NAME, REQUEST_NAME, TYPE_REFERENCE } from './base.ts'

type ResponseDecodeArgs = {
  context: GenerateContextType
  destinationPath: string
  schema: OasSchema | OasRef<'schema'>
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
  type: TypeSystemValue
  typeReference: JavaTypeName

  constructor({ context, destinationPath, schema }: ResponseDecodeArgs) {
    super({ context })

    this.type = toJacksonType({ schema, required: true, destinationPath, context })

    this.typeReference = new JavaTypeName({
      context,
      destinationPath,
      qualifiedName: TYPE_REFERENCE,
    })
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

  toString(): string {
    return `${CLIENT_NAME}.send(${REQUEST_NAME});`
  }
}

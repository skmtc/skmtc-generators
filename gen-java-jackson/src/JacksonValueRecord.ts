import type { GenerateContextType } from '@skmtc/core/generate'
import type { Maybe } from '@skmtc/core/Nothing'
import type { Stringable } from '@skmtc/core/Stringable'
import type { JavaBlockItem } from '@skmtc/lang-java/JavaBlock'
import { JavaCompactConstructor } from '@skmtc/lang-java/JavaConstructor'
import { JavaDoc } from '@skmtc/lang-java/JavaDoc'
import { JavaComponent, JavaRecord } from '@skmtc/lang-java/JavaRecord'
import { VALUE_NAME } from './base.ts'
import { JacksonDelegatingCreator, JacksonValue } from './JacksonAnnotations.ts'

type JacksonValueRecordArgs = {
  context: GenerateContextType
  destinationPath: string
  /** The name of the record. */
  name: string
  /** The Java type of the schema, as a type position writes it. */
  type: Stringable
  description: Maybe<string>
  /** The nested types of the file, which the record renders in its body. */
  nestedTypes: JavaBlockItem
}

/**
 * A model that is not an object with properties and not an enum: a
 * record with the one component `value`.
 *
 * ```java
 * public record Tags(
 *   @JsonValue List<String> value
 * ) {
 *   @JsonCreator(mode = JsonCreator.Mode.DELEGATING)
 *   public Tags {}
 * }
 * ```
 *
 * Java has no alias, so the model is a type of its own. Jackson reads and
 * writes the record as the JSON of its component: `["a", "b"]`, and not
 * `{"value": ["a", "b"]}`.
 */
export class JacksonValueRecord extends JavaRecord {
  constructor(
    { context, destinationPath, name, type, description, nestedTypes }:
      JacksonValueRecordArgs,
  ) {
    super({
      name,
      javadoc: new JavaDoc({ text: description }),
      components: [
        new JavaComponent({
          name: VALUE_NAME,
          type,
          annotations: [new JacksonValue({ context, destinationPath })],
        }),
      ],
      members: [
        new JavaCompactConstructor({
          name,
          annotations: [
            new JacksonDelegatingCreator({ context, destinationPath }),
          ],
        }),
        nestedTypes,
      ],
    })
  }
}

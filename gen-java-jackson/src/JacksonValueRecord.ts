import type { GenerateContextType } from '@skmtc/core/generate'
import { type Maybe, nothing, Present } from '@skmtc/core/Nothing'
import type { Stringable } from '@skmtc/core/Stringable'
import { JavaCompactConstructor } from '@skmtc/lang-java/JavaConstructor'
import { JavaDoc } from '@skmtc/lang-java/JavaDoc'
import { JavaComponent, JavaRecord } from '@skmtc/lang-java/JavaRecord'
import { VALUE_NAME } from './base.ts'
import { JacksonDelegatingCreator, JacksonValue } from './JacksonAnnotations.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type JacksonValueRecordArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  /** The name of the record. */
  name: string
  /** The Java type of the schema, as a type position writes it. */
  type: Stringable
  description: Maybe<string>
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
    { context, destinationPath, name, type, description }:
      JacksonValueRecordArgs,
  ) {
    super({
      name,
      javadoc: new Present(new JavaDoc({ text: description, returns: nothing })),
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
      ],
    })
  }
}

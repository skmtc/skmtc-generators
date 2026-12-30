import type { GenerateContextType } from '@skmtc/core/generate'
import { type Maybe, nothing, Present } from '@skmtc/core/Nothing'
import { JavaDoc } from '@skmtc/lang-java/JavaDoc'
import { JavaEnum, JavaEnumConstant } from '@skmtc/lang-java/JavaEnum'
import { JavaName } from '@skmtc/lang-java/JavaName'
import { JavaNameScope } from '@skmtc/lang-java/JavaNameScope'
import { UNDEFINED_NAME } from './base.ts'
import { JacksonEnumDefault, JacksonProperty } from './JacksonAnnotations.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type JacksonEnumArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  /** The name of the enum. */
  name: string
  values: string[]
  description: Maybe<string>
}

/**
 * A string with an enum: an enum with a constant for each value, and the
 * constant that Jackson reads any other value into.
 *
 * ```java
 * public enum OrderStatus {
 *   @JsonProperty("pending") PENDING,
 *   @JsonProperty("in progress") IN_PROGRESS,
 *   @JsonEnumDefaultValue UNDEFINED
 * }
 * ```
 *
 * Jackson writes a constant as the value in its annotation, and reads
 * one from it.
 */
export class JacksonEnum extends JavaEnum {
  constructor(
    { context, destinationPath, name, values, description }: JacksonEnumArgs,
  ) {
    // Two values can give one name: `+1` and `-1`. A value can give the
    // name of the last constant.
    const names = new JavaNameScope([UNDEFINED_NAME])

    super({
      name,
      javadoc: new Present(new JavaDoc({ text: description, returns: nothing })),
      constants: [
        ...values.map((value) =>
          new JavaEnumConstant({
            name: names.claim(new JavaName(value).toConstantName()),
            annotations: [
              new JacksonProperty({ context, destinationPath, key: value }),
            ],
          })
        ),
        new JavaEnumConstant({
          name: UNDEFINED_NAME,
          annotations: [new JacksonEnumDefault({ context, destinationPath })],
        }),
      ],
    })
  }
}

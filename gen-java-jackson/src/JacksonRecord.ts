import type { CustomValue } from '@skmtc/core/dsl'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { OasObject, OasRef, OasSchema } from '@skmtc/core/oas'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { JavaAnnotations } from '@skmtc/lang-java/JavaAnnotation'
import { JavaDoc, JavaDocParam } from '@skmtc/lang-java/JavaDoc'
import { JavaNameScope } from '@skmtc/lang-java/JavaNameScope'
import { JavaComponent, JavaRecord } from '@skmtc/lang-java/JavaRecord'
import { JavaSnippet } from '@skmtc/lang-java/JavaSnippet'
import { toComponentName } from './base.ts'
import { toJacksonType } from './Jackson.ts'
import { JacksonIgnoreUnknown, JacksonOmitNull, JacksonProperty } from './JacksonAnnotations.ts'

type JacksonRecordArgs = {
  context: GenerateContextType
  destinationPath: string
  objectSchema: OasObject
  generatorKey: GeneratorKey
}

/**
 * An object with properties, as a record is declared: what follows
 * `public record Order`.
 *
 * ```java
 * (
 *   @JsonProperty("id") String id,
 *   @JsonProperty("shipTo") @JsonInclude(JsonInclude.Include.NON_NULL) Address shipTo
 * ) {}
 * ```
 *
 * The record ignores a key that it has no component for, so it reads an
 * object with `additionalProperties`, and an object that the API adds a
 * property to, and keeps its declared properties only.
 */
export class JacksonRecord extends JavaSnippet {
  components: JacksonComponent[]
  // The type of each property by its key: the contract that peers read.
  properties: Record<string, TypeSystemValue>
  // The doc comment and the annotations above the declaration: Java's
  // definition reads them here.
  javadoc: JavaDoc
  annotations: JavaAnnotations
  value: JavaRecord

  constructor(
    { context, generatorKey, destinationPath, objectSchema }: JacksonRecordArgs,
  ) {
    super({
      context,
      generatorKey,
      stackTrail: objectSchema.stackTrail.clone(),
    })

    const { properties, required = [] } = objectSchema

    // Two keys can give one Java name (`user-id` and `user_id`), and a
    // record cannot have two components of one name.
    const names = new JavaNameScope()

    // `properties` is `null` on a nullable object with a `null` default.
    this.components = Object.entries(properties ?? {}).map(([key, property]) =>
      new JacksonComponent({
        context,
        destinationPath,
        key,
        name: names.claim(toComponentName(key)),
        property,
        // One record serves the request and the response. A `readOnly`
        // property is in responses only and a `writeOnly` one in requests
        // only, so neither can be required in the record.
        required: required.includes(key) && !property.isReadOnly() &&
          !property.isWriteOnly(),
      })
    )

    this.properties = Object.fromEntries(
      this.components.map((component) => [component.key, component.type]),
    )

    // A record has no comment on a component: its own comment describes each.
    this.javadoc = new JavaDoc({
      text: objectSchema.description,
      params: this.components.map((component) => component.description),
    })

    this.annotations = JavaAnnotations.toLines([
      new JacksonIgnoreUnknown({ context, destinationPath }),
    ])

    this.value = new JavaRecord({ components: this.components })
  }

  override toString(): string {
    return `${this.value}`
  }
}

type JacksonComponentArgs = {
  context: GenerateContextType
  destinationPath: string
  key: string
  /** The Java name: from `toComponentName`, and unique in its record. */
  name: string
  property: OasSchema | OasRef<'schema'> | CustomValue
  required: boolean
}

/**
 * One property of a record: its component, with the key on the wire in
 * an annotation.
 *
 * ```java
 * @JsonProperty("shipTo") @JsonInclude(JsonInclude.Include.NON_NULL) Address shipTo
 * ```
 *
 * Every type of a component can be `null`, which is the absent value.
 * This class is the one place that decides what a `null` writes: a
 * property that can be absent is left out of the JSON, and a required
 * property is written as `null`.
 */
class JacksonComponent extends JavaSnippet {
  key: string
  type: TypeSystemValue
  description: JavaDocParam
  component: JavaComponent

  constructor(
    { context, destinationPath, key, name, property, required }: JacksonComponentArgs,
  ) {
    super({ context })

    this.key = key

    this.type = toJacksonType({
      destinationPath,
      schema: property,
      required,
      context,
    })

    this.description = new JavaDocParam({
      name,
      text: 'description' in property ? property.description : undefined,
    })

    this.component = new JavaComponent({
      name,
      type: this.type,
      annotations: [
        new JacksonProperty({ context, destinationPath, key }),
        required ? undefined : new JacksonOmitNull({ context, destinationPath }),
      ],
    })
  }

  override toString(): string {
    return `${this.component}`
  }
}

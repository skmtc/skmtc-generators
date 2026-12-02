import type { CustomValue } from '@skmtc/core/CustomValue'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasObject } from '@skmtc/core/OasObject'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { JavaBlockItem } from '@skmtc/lang-java/JavaBlock'
import { JavaDoc, JavaDocParam } from '@skmtc/lang-java/JavaDoc'
import { JavaName } from '@skmtc/lang-java/JavaName'
import { JavaNameScope } from '@skmtc/lang-java/JavaNameScope'
import { JavaComponent, JavaRecord } from '@skmtc/lang-java/JavaRecord'
import { toJacksonValue } from './Jackson.ts'
import {
  JacksonIgnoreUnknown,
  JacksonOmitNull,
  JacksonProperty,
} from './JacksonAnnotations.ts'

type JacksonRecordArgs = {
  context: GenerateContextType
  destinationPath: string
  objectSchema: OasObject
  /** The name of the record. */
  name: string
  /** The nested types of the file, for the record of the file. A nested record has none. */
  nestedTypes: JavaBlockItem
}

/**
 * An object with properties: a record with a component for each.
 *
 * ```java
 * /**
 *  * An order.
 *  *
 *  * @param id The id of the order.
 *  *\/
 * @JsonIgnoreProperties(ignoreUnknown = true)
 * @JsonInclude(JsonInclude.Include.NON_NULL)
 * public record Order(
 *   @JsonProperty("id") String id,
 *   @JsonProperty("shipTo") OrderShipTo shipTo
 * ) {}
 * ```
 *
 * Every type of a component can be `null`, which is the absent value: a
 * record leaves a `null` out of the JSON it writes. So a required
 * property and one that can be absent have the same form.
 *
 * The record ignores a key that it has no component for, so it reads an
 * object with `additionalProperties`, and an object that the API adds a
 * property to, and keeps its declared properties only.
 */
export class JacksonRecord extends JavaRecord {
  constructor(
    { context, destinationPath, objectSchema, name, nestedTypes }:
      JacksonRecordArgs,
  ) {
    // Two keys can give one Java name (`user-id` and `user_id`), and a
    // record cannot have two components of one name.
    const names = new JavaNameScope()

    // `properties` is `null` on a nullable object with a `null` default.
    const components = Object.entries(objectSchema.properties ?? {}).map((
      [key, property],
    ) =>
      new JacksonComponent({
        context,
        destinationPath,
        key,
        name: names.claim(new JavaName(key).toMemberName()),
        property,
        inlineName: new JavaName(name, key).toTypeName(),
      })
    )

    super({
      name,
      // A record has no comment on a component: its own comment describes each.
      javadoc: new JavaDoc({
        text: objectSchema.description,
        params: components.map((component) => component.description),
      }),
      annotations: [
        new JacksonIgnoreUnknown({ context, destinationPath }),
        new JacksonOmitNull({ context, destinationPath }),
      ],
      components,
      members: [nestedTypes],
    })
  }
}

type JacksonComponentArgs = {
  context: GenerateContextType
  destinationPath: string
  key: string
  /** The Java name, unique in its record. */
  name: string
  property: OasSchema | OasRef<'schema'> | CustomValue
  /** The name of the type that the property declares when it is an inline object or enum. */
  inlineName: string
}

/**
 * One property of a record: its component, with the key on the wire in
 * an annotation.
 *
 * ```java
 * @JsonProperty("shipTo") OrderShipTo shipTo
 * ```
 */
class JacksonComponent extends JavaComponent {
  /** The line of the record's doc comment that describes the component. */
  description: JavaDocParam

  constructor(
    { context, destinationPath, key, name, property, inlineName }:
      JacksonComponentArgs,
  ) {
    super({
      name,
      type: toJacksonValue({
        context,
        destinationPath,
        schema: property,
        inlineName,
      }),
      annotations: [new JacksonProperty({ context, destinationPath, key })],
    })

    this.description = new JavaDocParam({
      name,
      text: 'description' in property ? property.description : undefined,
    })
  }
}

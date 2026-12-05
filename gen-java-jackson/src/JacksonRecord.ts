import type { CustomValue } from '@skmtc/core/CustomValue'
import type { GenerateContextType } from '@skmtc/core/generate'
import { toModelRef } from '@skmtc/core/ModelDriver'
import type { OasObject } from '@skmtc/core/OasObject'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { fromModelKey } from '@skmtc/core/refFns'
import type { JavaBlockItem } from '@skmtc/lang-java/JavaBlock'
import { JavaDoc, JavaDocParam } from '@skmtc/lang-java/JavaDoc'
import { JavaName } from '@skmtc/lang-java/JavaName'
import { JavaNameScope } from '@skmtc/lang-java/JavaNameScope'
import { JavaComponent, JavaRecord } from '@skmtc/lang-java/JavaRecord'
import { ADDITIONAL_PROPERTIES_NAME, toInlineName } from './base.ts'
import { toJacksonValue } from './Jackson.ts'
import {
  JacksonAlwaysInclude,
  JacksonAnyGetter,
  JacksonAnySetter,
  JacksonIgnoreUnknown,
  JacksonOmitNull,
  JacksonProperty,
  JacksonTypeName,
} from './JacksonAnnotations.ts'
import { JacksonMap } from './JacksonMap.ts'
import { JacksonProjection } from './JacksonProjection.ts'
import type { SealedMembership } from './SealedUnions.ts'

type JacksonRecordArgs = {
  context: GenerateContextType
  destinationPath: string
  objectSchema: OasObject
  /** The name of the record. */
  name: string
  /**
   * What the name of an inline property starts with: nothing for the
   * record of the file, and the name of a nested record for its own.
   */
  holder: string
  /** The nested types of the file, for the record of the file. A nested record has none. */
  nestedTypes: JavaBlockItem
  /** The sealed union that names the model of the record as a member. */
  membership: SealedMembership | undefined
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
 *   @JsonProperty("shipTo") ShipTo shipTo
 * ) {}
 * ```
 *
 * Every type of a component can be `null`, which is the absent value: a
 * record leaves a `null` out of the JSON it writes. A property that is
 * required and nullable has no absent value, so its `null` is written.
 *
 * The record ignores a key that it has no component for, so it reads an
 * object that the API adds a property to. When the schema has
 * `additionalProperties`, the last component is a map that holds each
 * of those keys.
 *
 * A record that is a member of a sealed union implements the interface
 * of the union, and has no component for the discriminator: Jackson
 * writes it from `@JsonTypeName`.
 */
export class JacksonRecord extends JavaRecord {
  constructor(
    {
      context,
      destinationPath,
      objectSchema,
      name,
      holder,
      nestedTypes,
      membership,
    }: JacksonRecordArgs,
  ) {
    // Two keys can give one Java name (`user-id` and `user_id`), and a
    // record cannot have two components of one name.
    const names = new JavaNameScope()
    const required = new Set(objectSchema.required ?? [])
    const union = new UnionMembership({ context, destinationPath, membership })

    // `properties` is `null` on a nullable object with a `null` default.
    const components = Object.entries(objectSchema.properties ?? {})
      .filter(([key]) => key !== union.key)
      .map(([key, property]) =>
        new JacksonComponent({
          context,
          destinationPath,
          key,
          name: names.claim(new JavaName(key).toMemberName()),
          property,
          required: required.has(key),
          inlineName: toInlineName(holder, key),
        })
      )

    const { additionalProperties = false } = objectSchema

    super({
      name,
      // A record has no comment on a component: its own comment describes each.
      javadoc: new JavaDoc({
        text: objectSchema.description,
        params: components.map((component) => component.description),
      }),
      annotations: [
        union.typeName,
        new JacksonIgnoreUnknown({ context, destinationPath }),
        new JacksonOmitNull({ context, destinationPath }),
      ],
      components: [
        ...components,
        additionalProperties === false
          ? undefined
          : new JacksonAdditionalProperties({
            context,
            destinationPath,
            objectSchema,
            name: names.claim(ADDITIONAL_PROPERTIES_NAME),
            inlineName: holder,
          }),
      ],
      interfaces: [union.interfaceName],
      members: [nestedTypes],
    })
  }
}

type UnionMembershipArgs = {
  context: GenerateContextType
  destinationPath: string
  membership: SealedMembership | undefined
}

/**
 * What a record takes from the sealed union that names its model as a
 * member. A record with no union takes nothing.
 */
class UnionMembership {
  /** The property that the record has no component for: the discriminator. */
  key: string | undefined
  /** The interface of the union, which the record implements. */
  interfaceName: string | undefined
  /** `@JsonTypeName("cat")`: the value of the discriminator for the record. */
  typeName: JacksonTypeName | undefined

  constructor({ context, destinationPath, membership }: UnionMembershipArgs) {
    this.key = membership?.key

    // The name that the run gave the union, with its counter when another
    // model has the name (`Pet2`).
    this.interfaceName = membership === undefined ? undefined : toModelRef({
      context,
      ref: fromModelKey(membership.unionName),
      destinationPath,
      projection: JacksonProjection,
      variant: 'main',
    }).settings.identifier.name

    this.typeName = membership === undefined ? undefined : new JacksonTypeName({
      context,
      destinationPath,
      value: membership.value,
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
  /** Whether the object requires the property. */
  required: boolean
  /** The name that the property asks for when it is an inline object or enum. */
  inlineName: string
}

/**
 * One property of a record: its component, with the key on the wire in
 * an annotation.
 *
 * ```java
 * @JsonProperty("shipTo") ShipTo shipTo
 * ```
 *
 * A property that is required and nullable is written also when it is
 * `null`:
 *
 * ```java
 * @JsonInclude(JsonInclude.Include.ALWAYS) @JsonProperty("nickname") String nickname
 * ```
 */
class JacksonComponent extends JavaComponent {
  /** The line of the record's doc comment that describes the component. */
  description: JavaDocParam

  constructor(
    { context, destinationPath, key, name, property, required, inlineName }:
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
      annotations: [
        new WrittenNull({ context, destinationPath, property, required })
          .annotation,
        new JacksonProperty({ context, destinationPath, key }),
      ],
    })

    this.description = new JavaDocParam({
      name,
      text: 'description' in property ? property.description : undefined,
    })
  }
}

type WrittenNullArgs = {
  context: GenerateContextType
  destinationPath: string
  property: OasSchema | OasRef<'schema'> | CustomValue
  required: boolean
}

/**
 * What the document says about a `null` of a property. A property that
 * is required and nullable has no absent value, so its `null` is written:
 * the component gets `@JsonInclude(JsonInclude.Include.ALWAYS)`.
 */
class WrittenNull {
  annotation: JacksonAlwaysInclude | undefined

  constructor(
    { context, destinationPath, property, required }: WrittenNullArgs,
  ) {
    const nullable = 'nullable' in property && property.nullable === true

    this.annotation = required && nullable
      ? new JacksonAlwaysInclude({ context, destinationPath })
      : undefined
  }
}

type JacksonAdditionalPropertiesArgs = {
  context: GenerateContextType
  destinationPath: string
  objectSchema: OasObject
  /** The Java name, unique in its record. */
  name: string
  /** The name that the record gives its inline types, which an inline value adds `Value` to. */
  inlineName: string
}

/**
 * The properties that a record has no component for: the
 * `additionalProperties` of its schema, as the last component.
 *
 * ```java
 * @JsonAnySetter @JsonAnyGetter Map<String, Long> additionalProperties
 * ```
 *
 * Jackson reads each key with no component into the map, and writes each
 * entry of the map as a property of the object.
 */
class JacksonAdditionalProperties extends JavaComponent {
  constructor(
    { context, destinationPath, objectSchema, name, inlineName }:
      JacksonAdditionalPropertiesArgs,
  ) {
    super({
      name,
      type: new JacksonMap({
        context,
        destinationPath,
        objectSchema,
        inlineName,
      }),
      annotations: [
        new JacksonAnySetter({ context, destinationPath }),
        new JacksonAnyGetter({ context, destinationPath }),
      ],
    })
  }
}

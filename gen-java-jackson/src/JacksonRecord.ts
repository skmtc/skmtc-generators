import { type Maybe, nothing, Present } from '@skmtc/core/Nothing'
import type { CustomValue } from '@skmtc/core/CustomValue'
import type { GenerateContextType } from '@skmtc/core/generate'
import { toModelRef } from '@skmtc/core/ModelDriver'
import type { OasObject } from '@skmtc/core/OasObject'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { fromModelKey } from '@skmtc/core/refFns'
import { JavaDoc, JavaDocParam } from '@skmtc/lang-java/JavaDoc'
import { JavaName } from '@skmtc/lang-java/JavaName'
import { JavaNameScope } from '@skmtc/lang-java/JavaNameScope'
import { JavaComponent, JavaRecord } from '@skmtc/lang-java/JavaRecord'
import { ADDITIONAL_PROPERTIES_NAME } from './base.ts'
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
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type JacksonRecordArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  objectSchema: OasObject
  /** The name of the record. */
  name: string
  /** The sealed unions that name the model of the record as a member. */
  membership: Maybe<SealedMembership>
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
 * A record that is a member of sealed unions implements the interface
 * of each, and has no component for the discriminator: Jackson
 * writes it from `@JsonTypeName`.
 */
export class JacksonRecord extends JavaRecord {
  constructor(
    {
      context,
      destinationPath,
      objectSchema,
      name,
      membership,
    }: JacksonRecordArgs,
  ) {
    // Two keys can give one Java name (`user-id` and `user_id`), and a
    // record cannot have two components of one name.
    const names = new JavaNameScope()
    const required = new Set(objectSchema.required)
    const union = new UnionMembership({ context, destinationPath, membership })

    const components = Object.entries(objectSchema.properties)
      .filter(([key]) => !union.omittedKeys.has(key))
      .map(([key, property]) =>
        new JacksonComponent({
          context,
          destinationPath,
          key,
          name: names.claim(new JavaName(key).toMemberName()),
          property,
          required: required.has(key),
        })
      )

    super({
      name,
      // A record has no comment on a component: its own comment describes each.
      javadoc: new Present(
        new JavaDoc({
          text: objectSchema.description,
          params: components.map((component) => component.description),
          returns: nothing,
        }),
      ),
      annotations: [
        union.typeName,
        new JacksonIgnoreUnknown({ context, destinationPath }),
        new JacksonOmitNull({ context, destinationPath }),
      ],
      components: [
        ...components,
        objectSchema.additionalProperties.map(() =>
          new JacksonAdditionalProperties({
            context,
            destinationPath,
            objectSchema,
            name: names.claim(ADDITIONAL_PROPERTIES_NAME),
          })
        ),
      ],
      interfaces: union.interfaceNames,
    })
  }
}

type UnionMembershipArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  membership: Maybe<SealedMembership>
}

/**
 * What a record takes from the sealed unions that name its model as a
 * member. A record with no union takes nothing.
 */
class UnionMembership {
  /** The keys that the record has no component for: the discriminator of the unions. */
  omittedKeys: Set<string>
  /** The interface of each union, which the record implements. */
  interfaceNames: string[]
  /** `@JsonTypeName("cat")`: the value of the discriminator for the record. */
  typeName: Maybe<JacksonTypeName>

  constructor({ context, destinationPath, membership }: UnionMembershipArgs) {
    this.omittedKeys = new Set(membership.map(({ key }) => [key]).valueOr([]))

    // The name that the run gave each union, with its counter when another
    // model has the name (`Pet2`).
    this.interfaceNames = membership.map(({ unionNames }) => unionNames).valueOr([]).map((unionName) =>
      toModelRef({
        context,
        ref: fromModelKey(unionName),
        destinationPath,
        projection: JacksonProjection,
        variant: 'main',
      }).settings.identifier.name
    )

    this.typeName = membership.map(({ value }) =>
      new JacksonTypeName({ context, destinationPath, value })
    )
  }
}

type JacksonComponentArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  key: string
  /** The Java name, unique in its record. */
  name: string
  property: OasSchema | OasRef<'schema'> | CustomValue
  /** Whether the object requires the property. */
  required: boolean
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
    { context, destinationPath, key, name, property, required }:
      JacksonComponentArgs,
  ) {
    super({
      name,
      type: toJacksonValue({
        context,
        destinationPath,
        schema: property,
        model: nothing,
      }),
      annotations: [
        new WrittenNull({ context, destinationPath, property, required }).annotation,
        new JacksonProperty({ context, destinationPath, key }),
      ],
    })

    this.description = new JavaDocParam({
      name,
      text: 'description' in property ? property.description : nothing,
    })
  }
}

type WrittenNullArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  property: OasSchema | OasRef<'schema'> | CustomValue
  required: boolean
}

/**
 * What the document says about a `null` of a property. A property that
 * is required and nullable has no absent value, so its `null` is written:
 * the component gets `@JsonInclude(JsonInclude.Include.ALWAYS)`.
 */
class WrittenNull {
  annotation: Maybe<JacksonAlwaysInclude>

  constructor(
    { context, destinationPath, property, required }: WrittenNullArgs,
  ) {
    // A component can say `nullable` itself, and a `$ref` to it has no
    // keyword of its own. The parser makes an inline object or enum a
    // component, with its `nullable`.
    const target = property.isRef() ? context.resolveSchemaRefOnce(property) : property

    const nullable = ('nullable' in property && property.nullable) ||
      ('nullable' in target && target.nullable)

    this.annotation = required && nullable
      ? new Present(new JacksonAlwaysInclude({ context, destinationPath }))
      : nothing
  }
}

type JacksonAdditionalPropertiesArgs = {
  context: GenerateContextType
  destinationPath: WorkspacePath
  objectSchema: OasObject
  /** The Java name, unique in its record. */
  name: string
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
    { context, destinationPath, objectSchema, name }:
      JacksonAdditionalPropertiesArgs,
  ) {
    super({
      name,
      type: new JacksonMap({
        context,
        destinationPath,
        objectSchema,
      }),
      annotations: [
        new JacksonAnySetter({ context, destinationPath }),
        new JacksonAnyGetter({ context, destinationPath }),
      ],
    })
  }
}

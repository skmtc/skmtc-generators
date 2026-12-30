import type { CustomValue } from '@skmtc/core/CustomValue'
import { Maybe, nothing } from '@skmtc/core/Nothing'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { OasUnion } from '@skmtc/core/OasUnion'
import { match } from 'ts-pattern'
import type { Scalar } from './enrichments.ts'

/** One property of a body schema: its name and its schema. */
export type BodyProperty = [string, OasSchema | OasRef<'schema'> | CustomValue]

/**
 * A property's schema in one member of a union body (spec R17a), or in an
 * object body (member 0), and, for each step of its path from the body,
 * whether that member's object requires the key there.
 */
export type PropertyVersion = {
  /** The index of the member in the union body. */
  member: number
  schema: OasSchema | OasRef<'schema'> | CustomValue
  steps: boolean[]
  /**
   * The schemas an object child takes its properties from: `schema` alone, or,
   * in a union property (R17b), the property's schema in each of that union's
   * members, together, as cf's `deepMergeObjects` does:
   * `--source-secret-client-email` in `r2 super-slurper jobs create` is in the
   * GCS member's `secret` only.
   */
  alternatives: (OasSchema | OasRef<'schema'> | CustomValue)[]
}

/** One property of a body schema, and what the members of the body say about it. */
export type BodyPropertyShape = {
  name: string
  /** Its schema in the first member that has it. */
  schema: OasSchema | OasRef<'schema'> | CustomValue
  /** Whether every member requires it. */
  required: boolean
  /** The properties that no member has together with it (spec R17). */
  conflicts: string[]
  /** The enum values that the members of a union give the property, merged, if any. */
  choices: Maybe<Scalar[]>
  /**
   * The properties that every member with it requires, when not every member
   * requires them (cf's `implies`): Cloudflare's automatic platform
   * optimization setting needs all six of its values.
   */
  implies: string[]
  /** Its schema in each member that has it. */
  versions: PropertyVersion[]
}

/** Arguments for {@link ObjectMember}. */
type ObjectMemberArgs = {
  /** A member of a union body, or the body itself, resolved. */
  schema: OasSchema
}

/** The properties and required names of an object schema. Any other schema has none. */
export class ObjectMember {
  properties: BodyProperty[]
  required: readonly string[]

  constructor({ schema }: ObjectMemberArgs) {
    const object = match(schema)
      .with({ type: 'object' }, (found) => Maybe.fromUndefined(found))
      .otherwise(() => nothing)

    this.properties = object.map(({ properties }) => Object.entries(properties)).valueOr([])
    this.required = object.map(({ required }) => required).valueOr([])
  }
}

/** Arguments for {@link UnionMembers}. */
type UnionMembersArgs = {
  union: OasUnion
  /** How many unions this one is inside. */
  depth: number
}

/**
 * The members of a union, with each nested union replaced by its own
 * members: a `oneOf` of `oneOf`s is one choice among all of them, as in
 * Cloudflare's DNS record bodies. The depth stops at 3, as cf's generator
 * stops, so a schema that refers to itself ends.
 */
export class UnionMembers {
  schemas: OasSchema[]

  constructor({ union, depth }: UnionMembersArgs) {
    this.schemas = union.members.flatMap((member) =>
      match(member.resolve())
        .returnType<OasSchema[]>()
        .with({ type: 'union' }, (nested) => depth < 3 ? new UnionMembers({ union: nested, depth: depth + 1 }).schemas : [])
        .otherwise((schema) => [schema])
    )
  }
}

/** Arguments for {@link MergedChoices}. */
type MergedChoicesArgs = {
  /** The property's name. */
  name: string
  members: ObjectMember[]
}

/**
 * The enum values of one property across the members of a union, merged, as
 * cf's `mergeEnumSchemas` merges them: Cloudflare's DNS record `type` is `A`
 * in one member and `AAAA` in another.
 */
export class MergedChoices {
  /** `nothing` when fewer than two members have the property, or when one of them does not give a string enum. */
  values: Maybe<Scalar[]>

  constructor({ name, members }: MergedChoicesArgs) {
    const enums = members
      .flatMap((member) => member.properties.filter(([property]) => property === name))
      .map(([, schema]) =>
        match(schema.resolve())
          .returnType<Maybe<Scalar[]>>()
          .with({ type: 'string' }, (string) =>
            string.enums.map((values) => values.flatMap((value) => (value === null ? [] : [value]))))
          .otherwise(() => nothing)
      )

    this.values = enums.length > 1 && enums.every((values) => !values.isNothing())
      ? Maybe.fromUndefined([...new Set(enums.flatMap((values) => values.valueOr([])))])
      : nothing
  }
}

/** The properties of a body schema, with what it requires and what cannot go together. */
export type BodyPropertiesShape = {
  properties: BodyPropertyShape[]
  /** Whether the body is a union: its options then conflict and imply by their members (spec R17a). */
  union: boolean
  /** Whether a member requires a property, so the members are distinct shapes whose options conflict. */
  distinct: boolean
}

/** Arguments for {@link UnionProperties}. */
type UnionPropertiesArgs = {
  /** The members of a `oneOf` or `anyOf`: core parses both as one union. */
  members: ObjectMember[]
}

/**
 * The properties of a union, as cf's generator reads them: every property of
 * every object member, with the schema of the first member that has it, and
 * the enum values of all of them. A property is required only when every
 * member requires it. When a member requires a property, the members are
 * distinct shapes, so two properties that no member has together conflict.
 */
export class UnionProperties {
  properties: BodyPropertyShape[]
  union = true
  distinct: boolean

  constructor({ members }: UnionPropertiesArgs) {
    const properties = members
      .flatMap((member) => member.properties)
      .filter(([name], index, all) => all.findIndex(([other]) => other === name) === index)
    const names = properties.map(([name]) => name)
    const distinct = members.some((member) => member.required.length > 0)
    const required = names.filter((name) => members.every((member) => member.required.includes(name)))

    this.distinct = distinct
    this.properties = properties.map(([name, schema]) => {
      // The members that have the property.
      const together = members.filter((member) => member.properties.some(([property]) => property === name))
      const others = names.filter((other) => other !== name)

      return {
        name,
        schema,
        required: required.includes(name),
        conflicts: distinct
          ? others.filter((other) =>
            !together.some((member) => member.properties.some(([property]) => property === other))
          )
          : [],
        choices: new MergedChoices({ name, members }).values,
        implies: others.filter((other) =>
          !required.includes(other) && together.every((member) => member.required.includes(other))
        ),
        versions: members.flatMap((member, index) =>
          member.properties
            .filter(([property]) => property === name)
            .map(([, version]) => ({
              member: index,
              schema: version,
              steps: [member.required.includes(name)],
              alternatives: [version],
            }))
        ),
      }
    })
  }
}

/** Arguments for {@link ObjectProperties}. */
type ObjectPropertiesArgs = {
  /** An object body, resolved. */
  schema: OasSchema
}

/** The properties of an object body: each is in one member, the body, so none conflicts and none implies. */
class ObjectProperties {
  properties: BodyPropertyShape[]
  union = false
  distinct = false

  constructor({ schema }: ObjectPropertiesArgs) {
    const member = new ObjectMember({ schema })

    this.properties = member.properties.map(([name, property]) => {
      const required = member.required.includes(name)

      return {
        name,
        schema: property,
        required,
        conflicts: [],
        choices: nothing,
        implies: [],
        versions: [{ member: 0, schema: property, steps: [required], alternatives: [property] }],
      }
    })
  }
}

/** Arguments for {@link BodyProperties}. */
type BodyPropertiesArgs = {
  /** The body schema of the default media type, resolved. */
  schema: OasSchema
}

/**
 * The properties of an object body, or of a union of objects. Any other body
 * has none, so it takes `--body` only (spec R18).
 */
export class BodyProperties {
  properties: BodyPropertyShape[]
  union: boolean
  distinct: boolean

  constructor({ schema }: BodyPropertiesArgs) {
    const shape = match(schema)
      .returnType<BodyPropertiesShape>()
      .with({ type: 'union' }, (union) =>
        new UnionProperties({
          members: new UnionMembers({ union, depth: 0 }).schemas.map((member) => new ObjectMember({ schema: member })),
        }))
      .otherwise((other) => new ObjectProperties({ schema: other }))

    this.properties = shape.properties
    this.union = shape.union
    this.distinct = shape.distinct
  }
}

import type { CustomValue } from '@skmtc/core/CustomValue'
import { type Maybe, nothing } from '@skmtc/core/Nothing'
import type { OasObject } from '@skmtc/core/OasObject'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type { OasUnion } from '@skmtc/core/OasUnion'
import { isEmpty } from '@skmtc/core/isEmpty'
import { match, P } from 'ts-pattern'
import {
  type BodyPropertiesShape,
  MergedChoices,
  ObjectMember,
  type PropertyVersion,
  UnionMembers,
  UnionProperties,
} from './BodyShape.ts'
import { CliFieldName, CliPropertyField } from './CliField.ts'
import type { CliWords } from './CliWords.ts'
import type { PropertyOverride, Scalar } from './enrichments.ts'
import { type CliLeaf, type LeafConstraint, mergeConstraints, toLeafConstraints } from './LeafConstraints.ts'

/** How many objects deep a body property's field option can be, as in cf (`propertiesFromSchema`). */
const MAX_NESTING = 3

/** Characters a property name cannot have in a flag segment, as in cf: such a property is set with `--body`. */
const UNFLAGGABLE = /[/~.[\]{}()]/

/**
 * A multipart file part's name that cf makes a flag of (`fileFlagSegment`):
 * letters, digits, `.`, `_` and `-`. The `_` or `.` at its start goes, and each
 * `.` is a word break: `_worker.bundle` is `--worker-bundle` (spec R19).
 */
const FILE_PART_NAME = /^[_.]*[A-Za-z0-9][A-Za-z0-9._-]*$/

/** Whether a schema is a file: `format: binary`, or a list of them. */
export const isFileSchema = (schema: OasSchema | OasRef<'schema'> | CustomValue | undefined): boolean =>
  match(schema?.resolve())
    .returnType<boolean>()
    .with({ type: 'string', format: { inner: 'binary' } }, () => true)
    .with({ type: 'array' }, ({ items }) =>
      match(items.resolve())
        .returnType<boolean>()
        .with({ type: 'string', format: { inner: 'binary' } }, () => true)
        .otherwise(() => false)
    )
    .otherwise(() => false)

/** Arguments for {@link toPropertyFields}. */
type CliPropertyFieldsArgs = {
  /** The property's own name: `lat`. */
  name: string
  /** The property's path in the body, which ends with its name: `['location', 'lat']`. */
  path: string[]
  /** The flag words of the object the property is in, for a nested one. */
  prefix: CliWords | undefined
  /** The property's schema in each member that has it, the first one's first (spec R17a). */
  versions: PropertyVersion[]
  /** Whether the body requires the property: its object lists it, and every object above it is required too. */
  required: boolean
  /** Overrides by property path, joined with `.`: `location.lat` for a nested one. */
  overrides: Record<string, PropertyOverride>
  /** The wire names of the properties this one cannot be given with, in a union. */
  conflicts: string[]
  /** The wire names of the properties a union member with this one requires (cf's `implies`). */
  implies: string[]
  /** The merged enum values across a union's members, for a property of a member. */
  choices: Maybe<Scalar[]>
  /** By wire name: what the members of a union body give each option, from {@link toLeafConstraints}. */
  constraints: Record<string, LeafConstraint>
  /**
   * Whether an object or a union with object members gets an option for each
   * property inside it. Not in a multipart body: as cf, it is one part, as JSON.
   */
  flatten: boolean
}

/** One version of an object property whose schema resolves to an object. */
type ObjectVersion = {
  version: PropertyVersion
  object: OasObject
}

/**
 * A body property that is flattened: an object or a union whose properties
 * are the options (spec R17, R17b). It has no option itself. Its `name`
 * override starts the names of the options inside it.
 */
export type CliContainer = {
  /** Its path in the body, joined with `.`: the key of its override. */
  wire: string
  /** Its schema in the first member that has it, resolved. */
  schema: OasSchema
}

/** The field options of a property, each one's leaf (what the members of a union body read), and the containers. */
export type FieldsPart = {
  fields: CliPropertyField[]
  leaves: CliLeaf[]
  containers: CliContainer[]
}

/** Whether `wire` is one of `wires`, or inside one of them: a conflict with `location` covers `location.lat`. */
const isCovered = (wires: string[], wire: string): boolean =>
  wires.some(other => wire === other || wire.startsWith(`${other}.`))

/** The parts of the properties of one container, one after the other, with the container first. */
const toFieldsPart = (container: CliContainer, parts: FieldsPart[]): FieldsPart => ({
  fields: parts.flatMap(({ fields }) => fields),
  leaves: parts.flatMap(({ leaves }) => leaves),
  containers: [container, ...parts.flatMap(({ containers }) => containers)]
})

/** Arguments for {@link toOptionSchema}. */
type PropertyOptionSchemaArgs = {
  /** The property's own name. */
  name: string
  /** Its schema, or `undefined` when no member has its whole path. */
  schema: OasSchema | OasRef<'schema'> | CustomValue | undefined
  override: PropertyOverride | undefined
  /** Whether it is a top-level part of a multipart body: a file part keeps its option, as cf names it (spec R19). */
  multipartPart: boolean
}

/**
 * The resolved schema of a body property that can have options, or
 * `undefined` when it has none and is set with `--body`: a `readOnly`
 * property (`isReadOnly()` reads it on a reference too, as Forge does), one
 * whose name cannot be a flag segment, and one the enrichment gives
 * `option: false` (spec R17e), with all inside it.
 */
export const toOptionSchema = ({
  name,
  schema,
  override,
  multipartPart
}: PropertyOptionSchemaArgs): OasSchema | CustomValue | undefined => {
  const fileName = multipartPart && isFileSchema(schema) && FILE_PART_NAME.test(name)
  const open =
    schema !== undefined &&
    !schema.isReadOnly() &&
    (fileName || !UNFLAGGABLE.test(name)) &&
    (override?.option.valueOr(true) ?? true)

  return open ? schema.resolve() : undefined
}

/** Arguments for {@link toSingleField}. */
type SinglePropertyFieldArgs = CliPropertyFieldsArgs & {
  /** The property's schema, resolved. */
  schema: OasSchema
}

/**
 * A property that is one option: a scalar, or a map, an array, a union of
 * scalars or an object at the depth limit, which takes JSON (R11). Its
 * conflicts and implies are its top-level property's, then what the members
 * of a union body give it.
 */
const toSingleField = ({
  name,
  path,
  prefix,
  versions,
  required,
  overrides,
  conflicts,
  implies,
  choices,
  constraints,
  schema
}: SinglePropertyFieldArgs): FieldsPart => {
  const wire = path.join('.')
  const extra = constraints[wire] ?? { conflicts: [], implies: [] }
  // A hidden object hides each option inside it: `from` hides `--from-count`.
  const hidden = path.some((_, index) => overrides[path.slice(0, index + 1).join('.')]?.hidden.valueOr(false) ?? false)

  const fields = [
    new CliPropertyField({
      name,
      path,
      prefix,
      schema,
      required,
      override: overrides[wire],
      hidden,
      conflicts: [...conflicts, ...extra.conflicts.filter(other => !isCovered(conflicts, other))],
      implies: [...implies, ...extra.implies.filter(other => !implies.includes(other))],
      choices
    })
  ]
  const leaves = [{ wire, path, required, versions }]

  return { fields, leaves, containers: [] }
}

/** Arguments for {@link toObjectFields}. */
type ObjectPropertyFieldsArgs = CliPropertyFieldsArgs & {
  /** The property's schema in the first member, resolved. */
  object: OasObject
}

/**
 * An object property (spec R17): flattened ({@link toFlattenedObjectFields}),
 * or, with no properties, at the depth limit, or in a multipart body, one
 * option that takes JSON.
 *
 * In a union body, the property's schema can differ between members (spec
 * R17a). As cf's `deepMergeObjects` does, the versions that are objects give
 * their properties together: Cloudflare's `hyperdrive create` has an empty
 * `integration` in one member and one with 6 properties in the other, so it
 * gets 6 options.
 */
const toObjectFields = ({ object, ...args }: ObjectPropertyFieldsArgs): FieldsPart => {
  const { path, versions, flatten } = args
  // A union property's child (R17b): the object of each of the union's members, together.
  const objects = versions.flatMap(version =>
    version.alternatives.flatMap(schema =>
      match(schema.resolve())
        .returnType<ObjectVersion[]>()
        .with({ type: 'object' }, resolved => [{ version, object: resolved }])
        .otherwise(() => [])
    )
  )
  const names = [
    ...new Set(objects.flatMap(({ object: member }) => Object.keys(member.properties)))
  ]
  const part =
    !flatten || names.length === 0 || path.length > MAX_NESTING
      ? toSingleField({ ...args, schema: object })
      : toFlattenedObjectFields({ ...args, object, objects, names })

  return part
}

/** Arguments for {@link toFlattenedObjectFields}. */
type FlattenedObjectFieldsArgs = ObjectPropertyFieldsArgs & {
  /** The object of each version, the first member's first. */
  objects: ObjectVersion[]
  /** The names of the properties of all of them together. */
  names: string[]
}

/**
 * An object property flattened, as cf does: each of its properties is a
 * field option named after both (`--location-lat`), down to
 * {@link MAX_NESTING} objects deep.
 */
const toFlattenedObjectFields = ({
  name,
  path,
  prefix,
  required,
  overrides,
  conflicts,
  implies,
  constraints,
  flatten,
  object,
  objects,
  names
}: FlattenedObjectFieldsArgs): FieldsPart => {
  const wire = path.join('.')
  // The same rule as the name of a field option: the override's name, else the wire name.
  const { words } = new CliFieldName({ wire: name, rename: overrides[wire]?.name ?? nothing, prefix })
  const members = objects.map(({ object: member }) => new ObjectMember({ schema: member }))

  return toFieldsPart(
    { wire, schema: object },
    names.map(
      childName =>
        toPropertyFields({
          name: childName,
          path: [...path, childName],
          prefix: words,
          versions: objects.flatMap(({ version, object: member }) =>
            Object.entries(member.properties)
              .filter(([property]) => property === childName)
              .map(([, child]) => ({
                member: version.member,
                schema: child,
                steps: [...version.steps, member.required.includes(childName)],
                alternatives: [child]
              }))
          ),
          required:
            required &&
            objects.every(({ object: member }) => member.required.includes(childName)),
          overrides,
          conflicts,
          implies,
          // As at the top level: the enum values that each version gives the property, together.
          choices: new MergedChoices({ name: childName, members }).values,
          constraints,
          flatten
        })
    )
  )
}

/** Arguments for {@link toUnionFields}. */
type UnionPropertyFieldsArgs = CliPropertyFieldsArgs & {
  /** The property's schema in the first member, resolved. */
  union: OasUnion
}

/**
 * A union property (R17b): flattened when it has an object member
 * ({@link toFlattenedUnionFields}), or, with none, at the depth limit, or in a
 * multipart body, one option that takes JSON. An `anyOf` is flattened as a
 * `oneOf` is; cf flattens a `oneOf` only.
 */
const toUnionFields = ({ union, ...args }: UnionPropertyFieldsArgs): FieldsPart => {
  const { path, flatten } = args
  const members = new UnionMembers({ union, depth: 0 }).schemas
  const objects = members.filter(member =>
    match(member)
      .returnType<boolean>()
      .with({ type: 'object' }, ({ properties }) => !isEmpty(properties))
      .otherwise(() => false)
  )
  const part =
    !flatten || objects.length === 0 || path.length > MAX_NESTING
      ? toSingleField({ ...args, schema: union })
      : toFlattenedUnionFields({ ...args, union, members })

  return part
}

/** Arguments for {@link toFlattenedUnionFields}. */
type FlattenedUnionFieldsArgs = UnionPropertyFieldsArgs & {
  /** The union's members, nested unions flattened. */
  members: OasSchema[]
}

/**
 * A union property flattened as a union body is (R17b): the properties of
 * its object members are options named after the union (`--value-pool-id`).
 * A member that is not an object with properties gets no option.
 */
const toFlattenedUnionFields = ({
  name,
  path,
  prefix,
  versions,
  required,
  overrides,
  conflicts,
  constraints,
  flatten,
  union,
  members
}: FlattenedUnionFieldsArgs): FieldsPart => {
  const shape = new UnionProperties({
    members: members.map(schema => new ObjectMember({ schema }))
  })
  const wire = path.join('.')
  const { words } = new CliFieldName({ wire: name, rename: overrides[wire]?.name ?? nothing, prefix })
  const toWires = (names: string[]): string[] => names.map(other => [...path, other].join('.'))
  const withInner = mergeConstraints(
    constraints,
    toUnionInnerConstraints({ path, words, shape, overrides, flatten })
  )

  return toFieldsPart(
    { wire, schema: union },
    shape.properties.map(
      child =>
        toPropertyFields({
          name: child.name,
          path: [...path, child.name],
          prefix: words,
          // This union's own members conflict and imply by `shape`. For the body's members, each option
          // inside it belongs to the members whose version is a union too: in `hyperdrive create` the
          // other member's `origin` is an empty object. It is required there when each of its members
          // requires it. The schema of each of this union's members goes with it, for an object child.
          versions: versions
            .filter(version =>
              match(version.schema.resolve())
                .returnType<boolean>()
                .with({ type: 'union' }, () => true)
                .otherwise(() => false)
            )
            .map(version => ({
              member: version.member,
              schema: child.schema,
              steps: [...version.steps, child.required],
              alternatives: child.versions.map(({ schema }) => schema)
            })),
          required: required && child.required,
          overrides,
          conflicts: [...conflicts, ...toWires(child.conflicts)],
          implies: toWires(child.implies),
          choices: child.choices,
          constraints: withInner,
          flatten
        })
    )
  )
}

/** Arguments for {@link toUnionInnerConstraints}. */
type UnionInnerConstraintsArgs = {
  path: string[]
  /** The union's flag words. */
  words: CliWords
  shape: BodyPropertiesShape
  overrides: Record<string, PropertyOverride>
  flatten: boolean
}

/**
 * As cf's oneOfConstraints, for a union property too: each option inside it,
 * at any depth, conflicts and needs by this union's own members
 * (`--host-hostname` needs `--host-resolver-network-tunnel-id`). A first
 * pass on the members' own versions finds the options and what each member
 * gives them. A member that is not an object with properties, as most of
 * Cloudflare's zone setting `value`s are, gets no option, as in cf: such a
 * value is set with `--body` only.
 */
const toUnionInnerConstraints = ({
  path,
  words,
  shape,
  overrides,
  flatten
}: UnionInnerConstraintsArgs): Record<string, LeafConstraint> => {
  return toLeafConstraints({
    leaves: shape.properties.flatMap(
      child =>
        toPropertyFields({
          name: child.name,
          path: [...path, child.name],
          prefix: words,
          versions: child.versions.map(version => ({
            ...version,
            // The steps above the union are given: every member is inside them.
            steps: [...path.map(() => true), ...version.steps]
          })),
          // As cf's `requiredProperty`: required within the union, whether or not the body requires it.
          required: child.required,
          overrides,
          conflicts: [],
          implies: [],
          choices: child.choices,
          constraints: {},
          flatten
        }).leaves
    ),
    distinct: shape.distinct,
    properties: shape.properties,
    depth: path.length
  })
}

/**
 * The field options of one body property (spec R17), by its kind: none
 * ({@link toOptionSchema}, a custom value, or a property with no type,
 * which cf sets with `--body` too), one option, a flattened object, or a
 * flattened union. A property with no option is set with `--body`.
 */
export const toPropertyFields = (args: CliPropertyFieldsArgs): FieldsPart => {
  const { name, path, versions, overrides, flatten } = args
  const option = toOptionSchema({
    name,
    schema: versions[0]?.schema,
    override: overrides[path.join('.')],
    multipartPart: !flatten && path.length === 1
  })
  const part = match(option)
    .returnType<FieldsPart>()
    // Under `system.anyOf: unknown`, an `anyOf` property is a property with no type.
    .with(
      P.union(undefined, { type: 'custom' }, { type: 'unknown' }),
      () => ({ fields: [], leaves: [], containers: [] })
    )
    .with({ type: 'object' }, object => toObjectFields({ ...args, object }))
    .with({ type: 'union' }, union => toUnionFields({ ...args, union }))
    .otherwise(schema => toSingleField({ ...args, schema }))

  return part
}

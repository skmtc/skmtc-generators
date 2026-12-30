import type { CustomValue } from '@skmtc/core/CustomValue'
import { nothing } from '@skmtc/core/Nothing'
import type { OasObject } from '@skmtc/core/OasObject'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { isEmpty } from '@skmtc/core/isEmpty'
import { match, P } from 'ts-pattern'
import { CliFieldName, CliPropertyField } from './CliField.ts'
import type { CliWords } from './CliWords.ts'
import type { PropertyOverride } from './enrichments.ts'

/** How many objects deep a body property's field option can be. An object below that takes JSON. */
const MAX_NESTING = 3

/** Characters a property name cannot have in a flag segment: such a property is set with `--body`. */
const UNFLAGGABLE = /[/~.[\]{}()]/

/**
 * A multipart file part's name that can be a flag: letters, digits, `.`, `_`
 * and `-`. The `_` or `.` at its start goes, and each `.` is a word break:
 * `_worker.bundle` is `--worker-bundle` (spec R19).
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
        .otherwise(() => false))
    .otherwise(() => false)

/**
 * A body property that is flattened: an object whose properties are the
 * options (spec R17). It has no option itself. Its `name` override starts the
 * names of the options inside it.
 */
export type CliContainer = {
  /** Its path in the body, joined with `.`: the key of its override. */
  wire: string
  /** Its schema, resolved. */
  schema: OasSchema
}

/** Arguments for {@link toOptionSchema}. */
type PropertyOptionSchemaArgs = {
  /** The property's own name. */
  name: string
  schema: OasSchema | OasRef<'schema'> | CustomValue
  override: PropertyOverride | undefined
  /** Whether it is a top-level part of a multipart body: a file part keeps its option (spec R19). */
  multipartPart: boolean
}

/**
 * The resolved schema of a body property that can have options, or
 * `undefined` when it has none and is set with `--body`: a `readOnly`
 * property (`isReadOnly()` reads it on a reference too), one whose name
 * cannot be a flag segment, and one the enrichment gives `option: false`
 * (spec R17e), with all inside it.
 */
export const toOptionSchema = (
  { name, schema, override, multipartPart }: PropertyOptionSchemaArgs,
): OasSchema | CustomValue | undefined => {
  const fileName = multipartPart && isFileSchema(schema) && FILE_PART_NAME.test(name)
  const open = !schema.isReadOnly() &&
    (fileName || !UNFLAGGABLE.test(name)) &&
    (override?.option.valueOr(true) ?? true)

  return open ? schema.resolve() : undefined
}

/** Arguments for {@link PropertyFields}. */
type PropertyFieldsArgs = {
  /** The property's own name: `lat`. */
  name: string
  /** The property's path in the body, which ends with its name: `['location', 'lat']`. */
  path: string[]
  /** The flag words of the object the property is in, for a nested one. */
  prefix: CliWords | undefined
  schema: OasSchema | OasRef<'schema'> | CustomValue
  /** Whether the body requires the property: its object lists it, and every object above it is required too. */
  required: boolean
  /** Overrides by property path, joined with `.`: `location.lat` for a nested one. */
  overrides: Record<string, PropertyOverride>
  /** Whether an object gets an option for each property inside it. Not in a multipart body: it is one part, as JSON. */
  flatten: boolean
}

/** The field options of some properties, and the objects that are flattened to give them. */
type FieldOptions = {
  fields: CliPropertyField[]
  containers: CliContainer[]
}

/** A property with no option: it is set with `--body`. */
const NO_OPTIONS: FieldOptions = { fields: [], containers: [] }

/** Arguments for {@link SingleField}. */
type SingleFieldArgs = PropertyFieldsArgs & {
  /** The property's schema, resolved. */
  resolved: OasSchema
}

/**
 * A property that is one option: a scalar, or a map, an array, a union or an
 * object at the depth limit, which takes JSON (spec R11).
 */
class SingleField {
  fields: CliPropertyField[]
  containers: CliContainer[] = []

  constructor({ name, path, prefix, required, overrides, resolved }: SingleFieldArgs) {
    // A hidden object hides each option inside it: `from` hides `--from-count`.
    const hidden = path.some((_, index) =>
      overrides[path.slice(0, index + 1).join('.')]?.hidden.valueOr(false) ?? false
    )

    this.fields = [
      new CliPropertyField({
        name,
        path,
        prefix,
        schema: resolved,
        required,
        override: overrides[path.join('.')],
        hidden,
      }),
    ]
  }
}

/** Arguments for {@link FlattenedObject}. */
type FlattenedObjectArgs = PropertyFieldsArgs & {
  /** The property's schema, resolved. */
  object: OasObject
}

/**
 * An object property flattened: each of its properties is a field option
 * named after both (`--location-lat`), down to {@link MAX_NESTING} objects
 * deep.
 */
class FlattenedObject {
  fields: CliPropertyField[]
  containers: CliContainer[]

  constructor({ name, path, prefix, required, overrides, flatten, object }: FlattenedObjectArgs) {
    const wire = path.join('.')
    // The same rule as the name of a field option: the override's name, else the wire name.
    const { words } = new CliFieldName({ wire: name, rename: overrides[wire]?.name ?? nothing, prefix })
    const children = Object.entries(object.properties).map(([childName, child]) =>
      new PropertyFields({
        name: childName,
        path: [...path, childName],
        prefix: words,
        schema: child,
        required: required && object.required.includes(childName),
        overrides,
        flatten,
      })
    )

    this.fields = children.flatMap(({ fields }) => fields)
    this.containers = [{ wire, schema: object }, ...children.flatMap(({ containers }) => containers)]
  }
}

/**
 * The field options of one body property (spec R17), by its kind: none
 * ({@link toOptionSchema}, or a custom value), a flattened object, or one
 * option. A union is one option that takes JSON: the generator does not
 * read its members.
 */
export class PropertyFields {
  fields: CliPropertyField[]
  containers: CliContainer[]

  constructor(args: PropertyFieldsArgs) {
    const { name, path, schema, overrides, flatten } = args
    const option = toOptionSchema({
      name,
      schema,
      override: overrides[path.join('.')],
      multipartPart: !flatten && path.length === 1,
    })
    const options = match(option)
      .returnType<FieldOptions>()
      .with(P.union(undefined, { type: 'custom' }), () => NO_OPTIONS)
      .with({ type: 'object' }, (object) =>
        flatten && !isEmpty(object.properties) && path.length <= MAX_NESTING
          ? new FlattenedObject({ ...args, object })
          : new SingleField({ ...args, resolved: object }))
      .otherwise((resolved) => new SingleField({ ...args, resolved }))

    this.fields = options.fields
    this.containers = options.containers
  }
}

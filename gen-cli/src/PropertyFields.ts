import type { CustomValue } from '@skmtc/core/CustomValue'
import { nothing } from '@skmtc/core/Nothing'
import type { OasObject } from '@skmtc/core/OasObject'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { isEmpty } from '@skmtc/core/isEmpty'
import { match, P } from 'ts-pattern'
import { toDottedName } from './base.ts'
import { CliFieldName, CliPropertyField, ValueShape } from './CliField.ts'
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

/** Arguments for {@link PropertyOption}. */
type PropertyOptionArgs = {
  /** The property's own name. */
  name: string
  schema: OasSchema | OasRef<'schema'> | CustomValue
  override: PropertyOverride | undefined
  /** Whether a file keeps its option when its name has a `.`: a top-level part of a multipart body (spec R19). */
  fileParts: boolean
}

/**
 * Whether a body property can have options. One that cannot is set with
 * `--body`: a `readOnly` property (`isReadOnly()` reads it on a reference
 * too), one whose name cannot be a flag segment, and one the enrichment
 * gives `option: false` (spec R17e), with all inside it.
 */
class PropertyOption {
  /** Whether its name can be a flag as the name of a file part. */
  fileName: boolean
  open: boolean
  /** The property's schema, resolved. `undefined` when it has no option. */
  schema: OasSchema | CustomValue | undefined

  constructor({ name, schema, override, fileParts }: PropertyOptionArgs) {
    this.fileName = fileParts && new ValueShape({ schema }).file && FILE_PART_NAME.test(name)
    this.open = !schema.isReadOnly() &&
      (this.fileName || !UNFLAGGABLE.test(name)) &&
      (override?.option.valueOr(true) ?? true)
    this.schema = this.open ? schema.resolve() : undefined
  }
}

/** Arguments for {@link PropertyFields}. */
type PropertyFieldsArgs = {
  /** The property's own name: `lat`. */
  name: string
  /** The property's path in the body, which ends with its name: `['location', 'lat']`. */
  path: string[]
  /** The path as one name: `location.lat`. It is the key of the property's override. */
  wire: string
  /** The flag words of the object the property is in, for a nested one. */
  prefix: CliWords | undefined
  schema: OasSchema | OasRef<'schema'> | CustomValue
  /** Whether the body requires the property: its object lists it, and every object above it is required too. */
  required: boolean
  /** Overrides by property path, joined with `.`: `location.lat` for a nested one. */
  overrides: Record<string, PropertyOverride>
  /** Whether an object gets an option for each property inside it. Not in a multipart body: it is one part, as JSON. */
  flatten: boolean
  /** Whether the property is a part of a multipart body, so that a file keeps its option when its name has a `.` (spec R19). */
  fileParts: boolean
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

  constructor({ name, path, wire, prefix, required, overrides, resolved }: SingleFieldArgs) {
    // A hidden object hides each option inside it: `from` hides `--from-count`.
    const hidden = path.some((_, index) =>
      overrides[path.slice(0, index + 1).join('.')]?.hidden.valueOr(false) ?? false
    )

    this.fields = [
      new CliPropertyField({
        name,
        path,
        wire,
        prefix,
        schema: resolved,
        required,
        override: overrides[wire],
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

  constructor({ name, path, wire, prefix, required, overrides, flatten, fileParts, object }: FlattenedObjectArgs) {
    // The same rule as the name of a field option: the override's name, else the wire name.
    const { words } = new CliFieldName({ wire: name, rename: overrides[wire]?.name ?? nothing, prefix })
    const children = Object.entries(object.properties).map(([childName, child]) =>
      new PropertyFields({
        name: childName,
        path: [...path, childName],
        wire: toDottedName({ parent: wire, name: childName }),
        prefix: words,
        schema: child,
        required: required && object.required.includes(childName),
        overrides,
        flatten,
        fileParts,
      })
    )

    this.fields = children.flatMap(({ fields }) => fields)
    this.containers = [{ wire, schema: object }, ...children.flatMap(({ containers }) => containers)]
  }
}

/**
 * The field options of one body property (spec R17), by its kind: none
 * ({@link PropertyOption}, or a custom value), a flattened object, or one
 * option. A union is one option that takes JSON: the generator does not
 * read its members.
 */
export class PropertyFields {
  fields: CliPropertyField[]
  containers: CliContainer[]

  constructor(args: PropertyFieldsArgs) {
    const { name, path, wire, schema, overrides, flatten, fileParts } = args
    const option = new PropertyOption({
      name,
      schema,
      override: overrides[wire],
      fileParts: fileParts && path.length === 1,
    })
    const options = match(option.schema)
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

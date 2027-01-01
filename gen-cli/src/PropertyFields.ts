import type { CustomValue } from '@skmtc/core/CustomValue'
import { List } from '@skmtc/core/List'
import { type Maybe, nothing, Present } from '@skmtc/core/Nothing'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'
import { TsSnippet } from '@skmtc/lang-typescript'
import type { OasObject } from '@skmtc/core/OasObject'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { isEmpty } from '@skmtc/core/isEmpty'
import { match } from 'ts-pattern'
import { toDottedName } from './base.ts'
import { CliFieldName, CliPropertyField, ValueShape } from './CliField.ts'
import { type CliNegation, CliOption } from './CliOption.ts'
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
  /** The property's schema, resolved. `nothing` when it has no option. */
  schema: Maybe<OasSchema | CustomValue>

  constructor({ name, schema, override, fileParts }: PropertyOptionArgs) {
    this.fileName = fileParts && new ValueShape({ schema }).file && FILE_PART_NAME.test(name)
    this.open = !schema.isReadOnly() &&
      (this.fileName || !UNFLAGGABLE.test(name)) &&
      (override?.option.valueOr(true) ?? true)
    this.schema = this.open ? new Present(schema.resolve()) : nothing
  }
}

/** Arguments for {@link PropertyOptions}. */
type PropertyOptionsArgs = {
  context: GenerateContextType
  /** The command file. */
  destinationPath: WorkspacePath
  /** The property's own name: `lat`. */
  name: string
  /** The property's path in the body, which ends with its name: `['location', 'lat']`. */
  path: string[]
  /** The path as one name: `location.lat`. It is the key of the property's override. */
  wire: string
  /** The flag words of the object the property is in, for a nested one. */
  prefix: Maybe<CliWords>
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

/**
 * The options of one body property (spec R17), as lines of the command's
 * chain. A property is one of three kinds:
 *
 * - One with no option ({@link PropertyOption}, or a custom value). It is
 *   set with `--body`, and this writes nothing.
 * - An object that is flattened: each property inside it has its options,
 *   named after both (`--location-lat`), down to {@link MAX_NESTING}
 *   objects deep.
 * - One option: a scalar, or a map, an array, a union or an object at the
 *   depth limit, which takes JSON (spec R11). The generator does not read
 *   the members of a union. A positional has a field and no option.
 */
export class PropertyOptions extends TsSnippet {
  /** The property's own name in the body. */
  name: string
  /** The property's own field: that of its option, or of its positional. `nothing` for a flattened object and for a property with no option. */
  field: Maybe<CliPropertyField>
  /** The property's own option. `nothing` also for a positional. */
  option: Maybe<CliOption>
  /** The properties inside a flattened object. */
  children: PropertyOptions[]
  /** The property's own option, then its `--no-<name>`. Empty for a flattened object and for a property with no option. */
  own: List<CliOption | CliNegation>
  /** The options of each property inside a flattened object. */
  inside: List<PropertyOptions>
  /** The field of each option and positional: the property's own, or those inside it. */
  fields: CliPropertyField[]
  /** The options, in the order that the command has them. */
  options: CliOption[]
  /** Each object that is flattened: this one, and those inside it. */
  containers: CliContainer[]

  constructor(args: PropertyOptionsArgs) {
    const { context, destinationPath, name, path, wire, prefix, schema, required, overrides, flatten, fileParts } = args

    super({ context })

    const open = new PropertyOption({
      name,
      schema,
      override: overrides[wire],
      fileParts: fileParts && path.length === 1,
    })
    const flattened = open.schema.map((resolved) =>
      match(resolved)
        .returnType<Maybe<OasObject>>()
        .with({ type: 'object' }, (object) =>
          flatten && !isEmpty(object.properties) && path.length <= MAX_NESTING ? new Present(object) : nothing)
        .otherwise(() =>
          nothing
        )
    )
    const single = open.schema.map((resolved) =>
      match(resolved)
        .returnType<Maybe<OasSchema>>()
        .with({ type: 'custom' }, () => nothing)
        // A flattened object has no option of its own.
        .otherwise((schema) => flattened.isNothing() ? new Present(schema) : nothing)
    )

    const children = flattened.map((object) => {
      // The same rule as the name of a field option: the override's name, else the wire name.
      const { words } = new CliFieldName({ wire: name, rename: overrides[wire]?.name ?? nothing, prefix })

      return Object.entries(object.properties).map(([childName, child]) =>
        new PropertyOptions({
          ...args,
          name: childName,
          path: [...path, childName],
          wire: toDottedName({ parent: wire, name: childName }),
          prefix: new Present(words),
          schema: child,
          required: required && object.required.includes(childName),
        })
      )
    }).valueOr([])
    const field = single.map((resolved) =>
      new CliPropertyField({
        name,
        path,
        wire,
        prefix,
        schema: resolved,
        required,
        override: overrides[wire],
        // A hidden object hides each option inside it: `from` hides `--from-count`.
        hidden: path.some((_, index) => overrides[path.slice(0, index + 1).join('.')]?.hidden.valueOr(false) ?? false),
      })
    )
    // A positional is an argument of the command, and the command writes it.
    const option = field.map((own): Maybe<CliOption> =>
      own.positional
        ? nothing
        : new Present(new CliOption({ context, field: own, cliName: own.name.kebab, destinationPath }))
    )

    this.name = name
    this.field = field
    this.option = option
    this.children = children
    this.own = new List<CliOption | CliNegation>(option.map((own) => [own, own.negation]).valueOr([]), '\n  ')
    this.inside = new List(children, '\n  ')
    this.fields = [...field.map((own) => [own]).valueOr([]), ...children.flatMap(({ fields }) => fields)]
    this.options = [...option.map((own) => [own]).valueOr([]), ...children.flatMap(({ options }) => options)]
    this.containers = [
      ...flattened.map((object): CliContainer[] => [{ wire, schema: object }]).valueOr([]),
      ...children.flatMap(({ containers }) => containers),
    ]
  }

  override toString(): string {
    return `${this.own}${this.inside}`
  }
}

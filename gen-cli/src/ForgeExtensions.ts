import { type Maybe, nothing } from '@skmtc/core/Nothing'
import { setting } from '@skmtc/core/setting'
import * as v from 'valibot'
import { CheckedExtensions, type ExtensionProblem } from './CheckedExtensions.ts'
import { type Availability, availabilitySchema, type ParameterOverride } from './enrichments.ts'

/** An `x-forge-params` entry, as Forge writes it: `fromFile` is `false` or `{ format }`. */
const forgeParameterSchema: v.GenericSchema<unknown, ParameterOverride> = v.pipe(
  v.object({
    description: setting(v.string()),
    default: setting(v.nullable(v.union([v.string(), v.number(), v.boolean()]))),
    hidden: setting(v.boolean()),
    required: setting(v.boolean()),
    choices: setting(v.array(v.union([v.string(), v.number(), v.boolean()]))),
    array: setting(v.boolean()),
    positional: setting(v.boolean()),
    fromFile: setting(
      v.union([v.literal(false), v.object({ format: v.picklist(['binary', 'base64', 'json']) })]),
    ),
  }),
  // The keys that an entry does not have: the parameter or its schema gives them.
  v.transform(({ fromFile, ...rest }) => ({
    ...rest,
    name: nothing,
    short: nothing,
    sensitive: nothing,
    fromFile: fromFile.map((value) => value === false ? nothing : value.format),
  })),
)

/** A group name: a dotted string, or one name for each level. Array elements are not split. */
export const groupNameSchema: v.GenericSchema<unknown, string[]> = v.union([
  v.pipe(v.string(), v.transform((name) => name.split('.'))),
  v.array(v.string()),
])

/** The `x-forge-*` keys of an Operation Object that this generator reads (spec §4). */
const forgeOperationSchema = v.object({
  'x-forge-group-name': setting(groupNameSchema),
  'x-forge-method-name': setting(v.string()),
  'x-forge-hidden': setting(v.boolean()),
  'x-forge-availability': setting(availabilitySchema),
  'x-forge-require-confirmation': setting(v.string()),
  'x-forge-epilogue': setting(v.string()),
  'x-forge-params': v.optional(v.record(v.string(), forgeParameterSchema), {}),
  // As Forge: an element that is not an object is no alias.
  'x-forge-aliases': setting(
    v.pipe(
      v.array(v.unknown()),
      v.transform((aliases) => aliases.filter(isExtensionRecord)),
    ),
  ),
})

/** Whether an `x-forge-aliases` element is an object of keys, as an Operation Object's extensions are. */
const isExtensionRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** Arguments for {@link ForgeExtensions}. */
type ForgeExtensionsArgs = {
  /** An Operation Object's extensions, or one `x-forge-aliases` entry. */
  extensionFields: Readonly<Record<string, unknown>>
}

/**
 * The operation's `x-forge-*` extensions, checked. A value of the wrong type
 * is left out and named in `problems`: the document is external data, and
 * the command logs it as a warning. Forge treats it as an error; here a bad
 * value must not stop generation. Other keys are ignored, `x-forge-skip`
 * too: which operations to generate is the consumer's choice, in
 * `skmtc.config.json` (spec §4).
 */
export class ForgeExtensions {
  group: Maybe<string[]>
  name: Maybe<string>
  hidden: Maybe<boolean>
  availability: Maybe<Availability>
  confirm: Maybe<string>
  epilogue: Maybe<string>
  /** `x-forge-params`, by name: a parameter's, or a body property's. */
  parameters: Record<string, ParameterOverride>
  /** `x-forge-aliases`: the keys of each alias (spec R3a). `nothing` when the operation has no such key. */
  aliases: Maybe<Record<string, unknown>[]>
  /** A sentence for each value left out. */
  problems: ExtensionProblem[]

  constructor({ extensionFields }: ForgeExtensionsArgs) {
    const { values: extensions, problems } = new CheckedExtensions({ schema: forgeOperationSchema, fields: extensionFields })

    this.problems = problems

    this.group = extensions['x-forge-group-name']
    this.name = extensions['x-forge-method-name']
    this.hidden = extensions['x-forge-hidden']
    this.availability = extensions['x-forge-availability']
    this.confirm = extensions['x-forge-require-confirmation']
    this.epilogue = extensions['x-forge-epilogue']
    this.parameters = extensions['x-forge-params']
    this.aliases = extensions['x-forge-aliases']
  }
}

/** Arguments for the classes that read the `x-` keys of one Parameter or Schema Object. */
export type ExtensionFieldsArgs = {
  extensionFields: Readonly<Record<string, unknown>>
}

/** The `x-forge-*` keys of a Parameter Object that this generator reads. */
const forgeParameterKeysSchema = v.object({ 'x-forge-parameter-name': setting(v.string()) })

/** The `x-forge-*` keys of a Parameter Object, checked (spec §4). */
export class ForgeParameterExtensions {
  name: Maybe<string>
  /** A sentence for each value left out. */
  problems: ExtensionProblem[]

  constructor({ extensionFields }: ExtensionFieldsArgs) {
    const { values, problems } = new CheckedExtensions({ schema: forgeParameterKeysSchema, fields: extensionFields })

    this.name = values['x-forge-parameter-name']
    this.problems = problems
  }
}

/** The `x-forge-*` keys of a parameter's or a property's schema that this generator reads. */
const forgeSchemaKeysSchema = v.object({
  'x-forge-sensitive': setting(v.boolean()),
  'x-forge-property-name': setting(v.string()),
})

/** The `x-forge-*` keys of a parameter's or a property's schema, checked (spec §4). */
export class ForgeSchemaExtensions {
  /** `x-forge-property-name`: read on body properties only. */
  name: Maybe<string>
  sensitive: Maybe<boolean>
  /** A sentence for each value left out. */
  problems: ExtensionProblem[]

  constructor({ extensionFields }: ExtensionFieldsArgs) {
    const { values: keys, problems } = new CheckedExtensions({ schema: forgeSchemaKeysSchema, fields: extensionFields })

    this.name = keys['x-forge-property-name']
    this.sensitive = keys['x-forge-sensitive']
    this.problems = problems
  }
}

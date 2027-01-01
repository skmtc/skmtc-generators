import { Maybe, nothing } from '@skmtc/core/Nothing'
import { setting } from '@skmtc/core/setting'
import * as v from 'valibot'

/** The stage of the API a command is in (spec §4), as `x-forge-availability` writes it. */
export type Availability = 'alpha' | 'beta' | 'preview' | 'generally-available' | 'deprecated' | 'legacy'

export const availabilitySchema: v.GenericSchema<Availability> = v.picklist([
  'alpha',
  'beta',
  'preview',
  'generally-available',
  'deprecated',
  'legacy',
])

/** How an option's value is read from `@path` (spec §4, `fromFile`). */
export type FromFile = 'binary' | 'base64' | 'json'

/** A parameter that every command fills from one global option, then one environment variable (spec R8). */
const contextParameterSchema = v.object({
  option: v.pipe(
    v.string(),
    v.description('The name of the global option, for example `account` gives `--account`.'),
  ),
  short: setting(v.pipe(v.pipe(v.string(), v.length(1)), v.description('One letter for a short option.'))),
  env: v.pipe(
    v.string(),
    v.description('The environment variable that gives the value when the option is not on the command line.'),
  ),
  description: setting(v.pipe(v.string(), v.description('The help text of the global option.'))),
})

/** A parameter that every command fills from one global option, then one environment variable (spec R8). */
export type ContextParameter = v.InferOutput<typeof contextParameterSchema>

/**
 * A pair of path parameters that context parameters fill (spec R8a), as cf
 * fills `{account_or_zone}/{account_or_zone_id}`: one takes the name of a
 * scope, the other the value of that scope's context parameter.
 */
const scopeParameterSchema = v.object({
  id: v.pipe(
    v.string(),
    v.description('The name of the path parameter that takes the value of the context parameter.'),
  ),
  scopes: v.pipe(
    v.array(
      v.object({
        value: v.pipe(
          v.string(),
          v.description('The text that the scope sends in the path, for example `accounts`.'),
        ),
        context: v.pipe(
          v.string(),
          v.description(
            'The context parameter that gives the id of this scope, by its name in the API document.',
          ),
        ),
      }),
    ),
    v.minLength(1),
    v.description(
      'The scopes, in order. The first is the default. Another is used only when its global option is on the command line.',
    ),
  ),
})

/**
 * A pair of path parameters that context parameters fill (spec R8a), as cf
 * fills `{account_or_zone}/{account_or_zone_id}`: one takes the name of a
 * scope, the other the value of that scope's context parameter.
 */
export type ScopeParameter = v.InferOutput<typeof scopeParameterSchema>

/** One scope of a {@link ScopeParameter}: the value it sends, and the context parameter that gives the id. */
export type Scope = ScopeParameter['scopes'][number]

/** A group's help text (spec §4, `groups`). */
const groupHelpSchema = v.object({
  description: v.pipe(v.string(), v.description('The help text of the group.')),
  epilogue: setting(
    v.pipe(v.string(), v.description('A text that help shows after the commands of the group.')),
  ),
})

/** A group's help text (spec §4, `groups`). */
export type GroupHelp = v.InferOutput<typeof groupHelpSchema>

/** A scalar an override can hold: a default, or one of its choices. */
export type Scalar = string | number | boolean

const scalarSchema: v.GenericSchema<Scalar> = v.union([v.string(), v.number(), v.boolean()])

const fromFileSchema: v.GenericSchema<FromFile> = v.picklist(['binary', 'base64', 'json'])

export const parameterOverrideSchema = v.object({
  name: setting(
    v.pipe(
      v.string(),
      v.description(
        'The name of the option or the positional, in place of the name of the parameter. For example `zone` gives `--zone`.',
      ),
    ),
  ),
  short: setting(
    v.pipe(
      v.pipe(v.string(), v.length(1)),
      v.description('One letter for a short option, for example `z` gives `-z`. The default is no short option.'),
    ),
  ),
  description: setting(
    v.pipe(
      v.string(),
      v.description('The help text, in place of the description of the parameter in the API document.'),
    ),
  ),
  default: setting(
    v.pipe(
      v.nullable(scalarSchema),
      v.description(
        'The value that the command sends when the option is not given. A default of the API document is not sent. `null` means no default: none is sent, and help shows none.',
      ),
    ),
  ),
  hidden: setting(
    v.pipe(
      v.boolean(),
      v.description('With `true`, help does not list the option. It still works. The default is `false`.'),
    ),
  ),
  required: setting(
    v.pipe(
      v.boolean(),
      v.description('With `true`, the command needs the value, also when the API document says it is optional.'),
    ),
  ),
  choices: setting(
    v.pipe(
      v.array(scalarSchema),
      v.description('The values that the option takes, in place of the `enum` of the schema.'),
    ),
  ),
  array: setting(
    v.pipe(
      v.boolean(),
      v.description('With `true`, the option can be given more than one time, and the command sends a list.'),
    ),
  ),
  positional: setting(
    v.pipe(
      v.boolean(),
      v.description(
        'With `true`, the value is a positional argument. With `false`, it is an option. The default: the last path parameter is the one positional, and each other parameter is an option.',
      ),
    ),
  ),
  fromFile: setting(
    v.pipe(
      fromFileSchema,
      v.description(
        'The value is read from a file, given as `@path`: `binary` sends the bytes, `base64` sends them as base64 text, `json` sends the parsed JSON.',
      ),
    ),
  ),
  sensitive: setting(
    v.pipe(
      v.boolean(),
      v.description(
        'With `true`, the value is a secret: `--dry-run` and error output show `<redacted>` in its place. The default is `false`.',
      ),
    ),
  ),
})

export const propertyOverrideSchema = v.object({
  name: setting(
    v.pipe(v.string(), v.description('The name of the option, in place of the name of the body property.')),
  ),
  short: setting(
    v.pipe(
      v.pipe(v.string(), v.length(1)),
      v.description('One letter for a short option. The default is no short option.'),
    ),
  ),
  description: setting(
    v.pipe(
      v.string(),
      v.description('The help text, in place of the description of the property in the API document.'),
    ),
  ),
  default: setting(
    v.pipe(
      v.nullable(scalarSchema),
      v.description(
        'The value that the command sends when the option is not given. A default of the API document is not sent. `null` means no default: none is sent, and help shows none.',
      ),
    ),
  ),
  hidden: setting(
    v.pipe(
      v.boolean(),
      v.description(
        'With `true`, help does not list the option. On an object, each option inside it is hidden. The default is `false`.',
      ),
    ),
  ),
  required: setting(
    v.pipe(
      v.boolean(),
      v.description('With `true`, the command needs the value, also when the API document says it is optional.'),
    ),
  ),
  choices: setting(
    v.pipe(
      v.array(scalarSchema),
      v.description('The values that the option takes, in place of the `enum` of the schema.'),
    ),
  ),
  fromFile: setting(
    v.pipe(
      fromFileSchema,
      v.description(
        'The value is read from a file, given as `@path`: `binary` sends the bytes, `base64` sends them as base64 text, `json` sends the parsed JSON.',
      ),
    ),
  ),
  sensitive: setting(
    v.pipe(
      v.boolean(),
      v.description(
        'With `true`, the value is a secret: `--dry-run` and error output show `<redacted>` in its place. The default is `false`.',
      ),
    ),
  ),
  positional: setting(
    v.pipe(
      v.boolean(),
      v.description(
        'With `true`, a top-level property that is a string, a number or a list of them is a positional argument, after those of the parameters.',
      ),
    ),
  ),
  option: setting(
    v.pipe(
      v.boolean(),
      v.description(
        'With `false`, the property and everything inside it has no option. Its value goes in `--body`. The default is `true`.',
      ),
    ),
  ),
})

export const commandEnrichmentSchema = setting(
  v.object({
    group: setting(
      v.pipe(
        v.string(),
        v.description(
          'The groups that the command is in, with a dot between them. `d1.time-travel` puts it under `d1 time-travel`. The default comes from the path of the operation.',
        ),
      ),
    ),
    name: setting(
      v.pipe(
        v.string(),
        v.description(
          'The name of the command in its group, for example `restore`. The default comes from the method and the path of the operation.',
        ),
      ),
    ),
    hidden: setting(
      v.pipe(
        v.boolean(),
        v.description('With `true`, help does not list the command. It still works. The default is `false`.'),
      ),
    ),
    availability: setting(
      v.pipe(
        availabilitySchema,
        v.description(
          'The stage of the command. Help shows each stage but `generally-available` as a tag, for example `[beta]`.',
        ),
      ),
    ),
    confirm: setting(
      v.pipe(
        v.string(),
        v.description(
          'The command asks this question before it sends the request, and `-f, --force` skips it. An empty text asks a standard question. The default: only a DELETE asks.',
        ),
      ),
    ),
    epilogue: setting(v.pipe(v.string(), v.description('A text that help shows after the options of the command.'))),
    parameters: setting(
      v.pipe(
        v.record(v.string(), parameterOverrideSchema),
        v.description('The settings of each parameter, by the name of the parameter in the API document.'),
      ),
    ),
    properties: setting(
      v.pipe(
        v.record(v.string(), propertyOverrideSchema),
        v.description(
          'The settings of each body property, by its path in the body, with a dot between names: `from.count`.',
        ),
      ),
    ),
  }),
)

export const generatorEnrichmentSchema = setting(
  v.object({
    bin: setting(
      v.pipe(
        v.string(),
        v.description(
          'The name of the program on the command line, for example `cf`. The default comes from the title of the API document.',
        ),
      ),
    ),
    description: setting(
      v.pipe(
        v.string(),
        v.description('The help text of the program, in place of `info.description` of the API document.'),
      ),
    ),
    contextParameters: setting(v.pipe(
      v.record(
        v.string(),
        contextParameterSchema,
      ),
      v.description(
        'Parameters that each command fills from one global option, and then from one environment variable. The key is the name of the parameter in the API document, for example `account_id`. A command has no option of its own for such a parameter.',
      ),
    )),
    scopeParameters: setting(v.pipe(
      v.record(
        v.string(),
        scopeParameterSchema,
      ),
      v.description(
        'A pair of path parameters that context parameters fill, such as `{account_or_zone}/{account_or_zone_id}`. The key is the name of the path parameter that takes the name of the scope.',
      ),
    )),
    groups: setting(v.pipe(
      v.record(
        v.string(),
        groupHelpSchema,
      ),
      v.description('The help text of each group, by its groups with a dot between them: `d1.time-travel`.'),
    )),
  }),
)

const enrichmentSchema = v.object({
  subject: commandEnrichmentSchema,
  generator: generatorEnrichmentSchema,
  stack: v.undefined(),
})

/** One parameter's overrides, by wire name (spec §4). The keys follow `x-forge-params`. */
export type ParameterOverride = v.InferOutput<typeof parameterOverrideSchema>

/**
 * One body property's overrides, by the property's path (spec §4). An
 * `x-forge-params` entry that names a body property has the same keys.
 */
export type PropertyOverride = v.InferOutput<typeof propertyOverrideSchema>

/** An override that sets nothing: each of its keys is `nothing`. */
export const NO_PARAMETER_OVERRIDE: ParameterOverride = v.parse(parameterOverrideSchema, {})
export const NO_PROPERTY_OVERRIDE: PropertyOverride = v.parse(propertyOverrideSchema, {})

export type EnrichmentSchema = v.InferOutput<typeof enrichmentSchema>

/**
 * The subject-scope settings of one command, at `[path][method][variant]`
 * (spec §4). An operation is one command for each of its variants (spec R3a).
 */
export type CommandEnrichment = EnrichmentSchema['subject']

/**
 * The generator-scope settings, at `skmtc.config.json` `[id]._generator`
 * (spec §4). The settings for credentials (`envPrefix`, `auth`, `security`,
 * spec R27 and R28) are `@skmtc/gen-sdk`'s: the SDK sends them.
 */
export type GeneratorEnrichment = EnrichmentSchema['generator']

export const toEnrichmentSchema = (): typeof enrichmentSchema => enrichmentSchema

/** Whether an override or an enrichment sets a value. A key that it does not set is `nothing`, which JSON drops. */
export const isSet = (settings: Record<string, Maybe<unknown>>): boolean =>
  Object.values(settings).some((value) => !value.isNothing())

/** The overrides that set a value, by name. `nothing` when there are none. */
export const toSetOverrides = <Override extends Record<string, Maybe<unknown>>>(
  entries: [string, Override][],
): Maybe<Record<string, Override>> => {
  const set = entries.filter(([, override]) => isSet(override))

  return set.length > 0 ? Maybe.fromUndefined(Object.fromEntries(set)) : nothing
}

/** An override that can name its field. */
type NamedOverride = Record<string, Maybe<unknown>> & { name: Maybe<string> }

/** Arguments for {@link toNamedOverrides}. */
type ToNamedOverridesArgs<Override extends NamedOverride> = {
  /** The overrides so far, by name. */
  overrides: Maybe<Record<string, Override>>
  /** The `name` setting to write, by the name of its override. */
  names: Record<string, string>
  /** The override that sets nothing. */
  none: Override
}

/** The overrides with each of `names` written as the `name` setting of its override. */
export const toNamedOverrides = <Override extends NamedOverride>(
  { overrides, names, none }: ToNamedOverridesArgs<Override>,
): Maybe<Record<string, Override>> => {
  const current: Record<string, Override> = overrides.valueOr({})

  return toSetOverrides(
    [...new Set([...Object.keys(current), ...Object.keys(names)])].map((key): [string, Override] => {
      const override = current[key] ?? none

      return [key, { ...override, name: Maybe.fromUndefined(names[key]).or(override.name) }]
    }),
  )
}

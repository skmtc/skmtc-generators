import { Maybe, nothing, Present } from '@skmtc/core/Nothing'
import type { OasOperation } from '@skmtc/core/OasOperation'
import type { GenerateContextType } from '@skmtc/core/generate'
import { normalizeWorkspacePath } from '@skmtc/core/normalizeWorkspacePath'
import { CliRequestBody } from './CliRequestBody.ts'
import {
  type CommandEnrichment,
  NO_PARAMETER_OVERRIDE,
  NO_PROPERTY_OVERRIDE,
  type ParameterOverride,
  type PropertyOverride,
  toNameOverrides,
} from './enrichments.ts'
import type { CliField } from './CliField.ts'
import { CommandFields } from './CommandFields.ts'
import { DefaultPlace, DefaultPlaces } from './DefaultPlaces.ts'
import { CLI_ROOT } from './paths.ts'
import { ProgramSettings } from './ProgramSettings.ts'

/** An option with the name that the defaults give it. */
type OptionName = {
  field: CliField
  /** The field's `name` setting. */
  name: string
}

/** The names of a command's options, as far as they are settled. */
type SettledNames = {
  /** The names that no later option can have. */
  taken: readonly string[]
  /** The options whose own name was taken. */
  renamed: OptionName[]
}

/** Arguments for {@link ClashNames}. */
type ClashNamesArgs = {
  /** The fields of the command, as the operation alone gives them. */
  fields: CommandFields
}

/**
 * The name of each option whose own name is taken (spec R15): it gets its
 * location as a suffix, `--force-query`, `--accept-header`. The options are
 * read in their order on the command, so a header that has the name of a
 * query option gets `-header`.
 */
class ClashNames {
  /** The `name` setting of each such parameter, by its name in the document. `nothing` when there is none. */
  parameters: Maybe<Record<string, ParameterOverride>>
  /** The `name` setting of each such body property, by its path in the body. `nothing` when there is none. */
  properties: Maybe<Record<string, PropertyOverride>>

  constructor({ fields }: ClashNamesArgs) {
    const { renamed } = fields.options.reduce<SettledNames>(({ taken, renamed }, field) => {
      const proposed = field.name.kebab

      if (!taken.includes(proposed)) {
        return { taken: [...taken, proposed], renamed }
      }

      // The setting of a nested property names the property alone: the words of its object come before it.
      const own = field.group.map((group) => proposed.slice(group.length + 1)).valueOr(proposed)

      return {
        taken: [...taken, `${proposed}-${field.location}`],
        renamed: [...renamed, { field, name: `${own}-${field.location}` }],
      }
    }, { taken: fields.reserved, renamed: [] })
    const entries = renamed.map(({ field, name }): [CliField, [string, string]] => [field, [field.wireName, name]])

    this.parameters = toNameOverrides(
      entries.filter(([field]) => field.location !== 'body').map(([, entry]) => entry),
      NO_PARAMETER_OVERRIDE,
    )
    this.properties = toNameOverrides(
      entries.filter(([field]) => field.location === 'body').map(([, entry]) => entry),
      NO_PROPERTY_OVERRIDE,
    )
  }
}

/** Arguments for {@link CommandDefaults}. */
type CommandDefaultsArgs = {
  context: GenerateContextType
  operation: OasOperation
}

/**
 * The enrichment defaults of one command, which `skmtc describe` reports
 * (spec §4.1): a `group` and a `name` when the place that method and path
 * give the command is taken, and a `name` for each option whose own name is
 * taken. They come from the operations and the settings of the program. No
 * key of the document is read.
 */
export class CommandDefaults {
  /** `nothing` when no name is taken. */
  subject: CommandEnrichment

  constructor({ context, operation }: CommandDefaultsArgs) {
    const places = context.insert({ projection: DefaultPlaces }).toValue()
    // Where the defaults put the command. An operation that `places` leaves out has a path that names no command,
    // and its own place says so.
    const { place, group, name } = Maybe.fromUndefined(places.byOperation.get(operation))
      .valueOrElse(() => new DefaultPlace({ operation, group: nothing, name: nothing }))
    // The options of the body are producers, and a producer names the file of its imports: the
    // command's. The defaults write no file.
    const destinationPath = normalizeWorkspacePath(`${CLI_ROOT}/${place.path}.ts`)
    const { parameters, properties } = new ClashNames({
      fields: new CommandFields({
        operation,
        parameters: {},
        program: new ProgramSettings({ context }),
        requestBody: new CliRequestBody({ context, destinationPath, operation, overrides: {} }),
        cliName: place.name.kebab,
      }),
    })

    this.subject = [group, name, parameters, properties].every((setting) => setting.isNothing())
      ? nothing
      : new Present({
        group,
        name,
        hidden: nothing,
        availability: nothing,
        confirm: nothing,
        epilogue: nothing,
        parameters,
        properties,
      })
  }
}

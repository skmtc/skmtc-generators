import type { DeclaredProjection } from '@skmtc/core/DeclaredProjection'
import type { Method } from '@skmtc/core/Method'
import { nothing } from '@skmtc/core/Nothing'
import { type OasOperationEntry, toOasOperationEntry } from '@skmtc/core/toOasOperationEntry'
import { BodyMediaTypes, sdkProjections } from '@skmtc/gen-sdk'
import denoJson from '../deno.json' with { type: 'json' }
import { CliCommand } from './CliCommand.ts'
import { CliGroup } from './CliGroup.ts'
import type { CliParent } from './CliParent.ts'
import { CliProgram } from './CliProgram.ts'
import { CommandDefaults } from './CommandDefaults.ts'
import { CommandPlace } from './CommandPlace.ts'
import { type EnrichmentSchema, toEnrichmentSchema } from './enrichments.ts'

/** The methods a command can be named for (spec §5.2). */
const commandMethods: readonly Method[] = ['get', 'post', 'put', 'patch', 'delete', 'head']

/**
 * Every projection class this generator can insert: the command, and those
 * of `@skmtc/gen-sdk`, for the request function that a command calls and the
 * schemas that check its values.
 */
export const commanderProjections: readonly DeclaredProjection[] = [CliCommand, ...sdkProjections]

/**
 * One command for each variant of an operation in the config (spec R3a).
 *
 * The entry inserts the command into the Index that holds it: its last
 * group, or the program when it is in no group. It reaches that Index from
 * the program, each group inserted into the one above.
 */
export const commanderEntry: OasOperationEntry<EnrichmentSchema> = toOasOperationEntry<EnrichmentSchema>({
  id: denoJson.name,
  toEnrichmentSchema,
  projections: commanderProjections,
  // Structure only: the operations a command can be built for. Which of them
  // to generate is the consumer's choice, in `skmtc.config.json` `include` or `skip`.
  isSupported({ operation }) {
    return (
      commandMethods.includes(operation.method) &&
      // Spec R19: an operation whose body has no media type the CLI can build has no command.
      new BodyMediaTypes({ operation }).supported
    )
  },
  // An operation is one command for each of its variants in the config (spec R3a).
  supportsVariant: () => true,
  // The `name` of each option whose own name is taken (spec §4.1, R15).
  toEnrichmentDefaults({ operation, context }) {
    return { subject: new CommandDefaults({ context, operation }).subject, generator: nothing, stack: undefined }
  },
  transform({ context, operation, variant }) {
    const enrichments = commanderEntry.toEnrichments({ operation, context, variant })
    const { groups } = new CommandPlace({ operation, enrichment: enrichments.subject })
    const program = context.insert({ projection: CliProgram }).toValue()

    groups
      .reduce<CliParent>((parent, params) => parent.insert({ projection: CliGroup, params }).toValue(), program)
      .insert({ projection: CliCommand, operation, variant })
  },
})

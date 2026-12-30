import type { DeclaredProjection } from '@skmtc/core/DeclaredProjection'
import type { Method } from '@skmtc/core/Method'
import { type OasOperationEntry, toOasOperationEntry } from '@skmtc/core/toOasOperationEntry'
import { BodyMediaTypes, sdkProjections } from '@skmtc/gen-sdk'
import denoJson from '../deno.json' with { type: 'json' }
import { CliCommandBase, toCommandSources } from './base.ts'
import { CliCommand } from './CliCommand.ts'
import { CliGroup } from './CliGroup.ts'
import type { CliParent } from './CliParent.ts'
import { CliProgram } from './CliProgram.ts'
import { CommandDocument } from './CommandDocument.ts'
import { CommandPlace, type ParentPath, ProgramPath } from './CommandPlace.ts'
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
 * One command for each variant of an operation (spec R3a). The document's
 * `x-forge-aliases` are variants of the seed: `toVariants` names them, and
 * the host writes the seed into the config.
 *
 * The entry inserts the command into the Index that holds it: its last
 * group, or the program when it is in no group. It reaches that Index from
 * the program, each group inserted into the one above.
 */
export const commanderEntry: OasOperationEntry<EnrichmentSchema> =
  toOasOperationEntry<EnrichmentSchema>({
    id: denoJson.name,
    toEnrichmentSchema,
    projections: commanderProjections,
    // Structure only: the operations a command can be built for. Which of them
    // to generate is the consumer's choice, in `skmtc.config.json` `include` or `skip`.
    isSupported({ operation }) {
      const document = new CommandDocument({ operation, extensionFields: operation.extensionFields })

      return (
        commandMethods.includes(operation.method) &&
        // Spec R19: an operation whose body has no media type the CLI can build has no command.
        new BodyMediaTypes({ operation }).supported &&
        // Spec R3a: `x-forge-aliases: []` makes no command, as in Forge.
        document.variants.main !== undefined
      )
    },
    toVariants({ operation }) {
      const document = new CommandDocument({ operation, extensionFields: operation.extensionFields })

      return Object.keys(document.variants)
    },
    toEnrichmentDefaults: CliCommandBase.toEnrichmentDefaults,
    transform({ context, operation, variant }) {
      const enrichments = commanderEntry.toEnrichments({ operation, context, variant })
      const { groups } = new CommandPlace({ operation, ...toCommandSources({ operation, enrichments, variant }) })
      const program = context
        .insert<CliProgram, ParentPath>({ projection: CliProgram, params: new ProgramPath() })
        .toValue()

      groups
        .reduce<CliParent>(
          (parent, params) => parent.insert<CliGroup, ParentPath>({ projection: CliGroup, params }).toValue(),
          program
        )
        .insert({ projection: CliCommand, operation, variant })
    }
  })

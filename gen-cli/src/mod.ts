import type { DeclaredProjection } from '@skmtc/core/DeclaredProjection'
import type { Method } from '@skmtc/core/Method'
import { nothing } from '@skmtc/core/Nothing'
import { type OasOperationEntry, toOasOperationEntry } from '@skmtc/core/toOasOperationEntry'
import { BodyMediaTypes, sdkProjections } from '@skmtc/gen-sdk'
import denoJson from '../deno.json' with { type: 'json' }
import { toIgnoredProblem } from './base.ts'
import { CliCommand } from './CliCommand.ts'
import { CliGroup } from './CliGroup.ts'
import type { CliParent } from './CliParent.ts'
import { CliProgram } from './CliProgram.ts'
import { CommandDefaults } from './CommandDefaults.ts'
import { CommandDocument } from './CommandDocument.ts'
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
      return (
        commandMethods.includes(operation.method) &&
        // Spec R19: an operation whose body has no media type the CLI can build has no command.
        new BodyMediaTypes({ operation }).supported
      )
    },
    // The seed only: a run reads no key of the document's operations.
    // Its variants are the keys of the operation in the config.
    toVariants({ operation }) {
      const document = new CommandDocument({ operation, extensionFields: operation.extensionFields })

      return Object.keys(document.variants)
    },
    // What the document says about the command of a variant, as an enrichment
    // (spec §4.1). It is the one place that reads the keys of an operation: a
    // run reads the config only.
    toEnrichmentDefaults({ operation, context, variant }) {
      const document = new CommandDocument({ operation, extensionFields: operation.extensionFields }).variants[variant]

      if (document === undefined) {
        return undefined
      }

      const defaults = new CommandDefaults({ context, operation, document })

      defaults.problems.forEach((problem) => context.logger.warn(toIgnoredProblem(problem)))

      return { subject: defaults.subject, generator: nothing, stack: undefined }
    },
    transform({ context, operation, variant }) {
      const enrichments = commanderEntry.toEnrichments({ operation, context, variant })
      const { groups } = new CommandPlace({ operation, enrichment: enrichments.subject })
      const program = context.insert({ projection: CliProgram }).toValue()

      groups
        .reduce<CliParent>((parent, params) => parent.insert({ projection: CliGroup, params }).toValue(), program)
        .insert({ projection: CliCommand, operation, variant })
    }
  })

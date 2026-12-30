import { type Method, type OasOperationEntry, toOasOperationEntry } from '@skmtc/core'
import type { DeclaredProjection } from '@skmtc/core/DeclaredProjection'
import denoJson from '../deno.json' with { type: 'json' }
import { CliCommandBase } from './base.ts'
import { CliCommand } from './CliCommand.ts'
import { CliGroup } from './CliGroup.ts'
import { CliLazyChild } from './CliLazyChild.ts'
import { CliProgram } from './CliProgram.ts'
import { CommandDocument } from './CommandDocument.ts'
import { CommandPlace, type ParentPath, ProgramPath } from './CommandPlace.ts'
import { CommandSettings, type CommandSources } from './CommandSettings.ts'
import { BodyMediaTypes, sdkProjections } from '@skmtc/gen-sdk'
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
 * One command for each operation, or one for each of its aliases (spec
 * R3a). The entry inserts the command into the Index that holds it: its
 * last group, which it reaches from the top one, each group inserted into the
 * one above. The program holds a lazy child for the top group, or for a
 * command in no group (spec R42).
 */
export const commanderEntry: OasOperationEntry<EnrichmentSchema> =
  toOasOperationEntry<EnrichmentSchema>({
    id: denoJson.name,
    toEnrichmentSchema,
    projections: commanderProjections,
    // Structure only: the operations a command can be built for. Which of them
    // to generate is the consumer's choice, in `skmtc.config.json` `include` or `skip`.
    isSupported({ operation }) {
      // Spec R19: an operation whose body has no media type the CLI can build has no command.
      return (
        commandMethods.includes(operation.method) &&
        new BodyMediaTypes({ operation }).supported
      )
    },
    toEnrichmentDefaults: CliCommandBase.toEnrichmentDefaults,
    transform({ context, operation, variant }) {
      const enrichment = commanderEntry.toEnrichments({ operation, context, variant }).subject
      const document = new CommandDocument({ operation, extensionFields: operation.extensionFields })
      // As Forge: each alias is a command in place of the operation's own (spec R3a).
      // The aliases are the enrichment's, else the document's.
      const commands: CommandSources[] =
        enrichment?.aliases?.map(alias => ({ enrichment: alias })) ??
        document.aliases?.map(alias => ({ document: alias })) ?? [{ enrichment, document }]

      commands.forEach(sources => {
        const options = {
          place: new CommandPlace({ operation, ...sources }),
          settings: new CommandSettings(sources)
        }

        const command = { projection: CliCommand, operation, variant, options }
        const program = context
          .insert<CliProgram, ParentPath>({ projection: CliProgram, params: new ProgramPath() })
          .toValue()
        const [top, ...lower] = options.place.groups
        const group = top === undefined
          ? undefined
          : context.insert<CliGroup, ParentPath>({ projection: CliGroup, params: top })
        // The top-level child: the top group, or the command when it is in no group.
        const child = group ?? context.insert(command)
        const { cliName, hidden, listed } = child.toValue()

        program.insert({
          projection: CliLazyChild,
          params: {
            cliName,
            identifier: child.toName(),
            exportPath: child.toExportPath(),
            hidden,
            summary: listed
          }
        })

        if (group !== undefined) {
          lower
            .reduce<CliGroup>(
              (parent, params) =>
                parent.insert<CliGroup, ParentPath>({ projection: CliGroup, params }).toValue(),
              group.toValue()
            )
            .insert(command)
        }
      })
    }
  })

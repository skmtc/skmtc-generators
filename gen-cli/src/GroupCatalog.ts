import type { Maybe } from '@skmtc/core/Nothing'
import { setting } from '@skmtc/core/setting'
import * as v from 'valibot'
import { GroupChain } from './CommandPlace.ts'
import type { GroupHelp } from './enrichments.ts'
import { CheckedExtensions, type ExtensionProblem } from './CheckedExtensions.ts'

/** A metadata node of `x-forge-commands`: help text and nested groups. Method lists are not read. */
type ForgeCommandNode = {
  description: Maybe<string>
  'x-forge-epilogue': Maybe<string>
  /** The nested groups, by name. None when the node leaves them out. */
  groups: Record<string, ForgeCommandNode>
}

const forgeCommandNodeSchema: v.GenericSchema<unknown, ForgeCommandNode> = v.object({
  description: setting(v.string()),
  'x-forge-epilogue': setting(v.string()),
  groups: v.optional(v.record(v.string(), v.lazy(() => forgeCommandNodeSchema)), {}),
})

/** One `x-forge-group-info` entry. */
type ForgeGroupInfo = {
  description: Maybe<string>
  'x-forge-epilogue': Maybe<string>
}

/** The root `x-forge-*` keys this generator reads: group help only. A key the document leaves out is empty. */
const forgeRootSchema = v.object({
  'x-forge-commands': v.optional(v.record(v.string(), forgeCommandNodeSchema), {}),
  'x-forge-group-info': v.optional(
    v.record(
      v.string(),
      v.record(
        v.string(),
        v.object({ description: setting(v.string()), 'x-forge-epilogue': setting(v.string()) }),
      ),
    ),
    {},
  ),
})

/** Arguments for {@link CommandNodeHelp}. */
type CommandNodeHelpArgs = {
  /** The names of the node's group, top level first. A name may itself be dotted. */
  names: string[]
  node: ForgeCommandNode
}

/** The help of one node of `x-forge-commands`, and of each group inside it. */
class CommandNodeHelp {
  /** Each group's help, by the key of its `GroupPath`. A node with no description gives its group no help. */
  entries: [string, GroupHelp][]

  constructor({ names, node }: CommandNodeHelpArgs) {
    const own = node.description.map((description): [string, GroupHelp][] => {
      const { group } = new GroupChain({ names: names.flatMap((name) => name.split('.')) })

      return group
        .map(({ key }): [string, GroupHelp][] => [[key, { description, epilogue: node['x-forge-epilogue'] }]])
        .valueOr([])
    })
    const inside = Object.entries(node.groups).flatMap(([name, child]) =>
      new CommandNodeHelp({ names: [...names, name], node: child }).entries
    )

    this.entries = [...own.valueOr([]), ...inside]
  }
}

/** Arguments for {@link GroupCatalog}. */
type GroupCatalogArgs = {
  /** The document root's extensions. */
  extensionFields: Readonly<Record<string, unknown>>
  /** The generator enrichment `groups`, by dotted group path. */
  groups: Maybe<Record<string, GroupHelp>>
}

/**
 * The help text of every group (spec R37), by the key of its `GroupPath`.
 * Forge matches group names as names, so `time_travel` and `time-travel`
 * are the same group, and a name of the document may itself be dotted. It
 * comes from three sources, first wins:
 * the generator enrichment `groups`, then `x-forge-group-info`, then
 * `x-forge-commands`. Built once, by the program, and handed down the tree.
 */
export class GroupCatalog {
  byKey: Map<string, GroupHelp>
  /** A sentence for each document value left out: the program logs it as a warning. */
  problems: ExtensionProblem[]

  constructor({ extensionFields, groups }: GroupCatalogArgs) {
    const { values: forge, problems } = new CheckedExtensions({ schema: forgeRootSchema, fields: extensionFields })

    this.problems = problems

    const fromCommands = Object.entries(forge['x-forge-commands']).flatMap(([name, node]) =>
      new CommandNodeHelp({ names: [name], node }).entries
    )

    const fromGroupInfo: [string, GroupHelp][] = Object.entries(forge['x-forge-group-info']).flatMap(
      ([top, paths]) =>
        Object.entries(paths).flatMap(([path, info]: [string, ForgeGroupInfo]): [string, GroupHelp][] =>
          info.description
            .map((description): [string, GroupHelp][] => {
              const { group } = new GroupChain({ names: [...top.split('.'), ...path.split('.')] })

              return group
                .map(({ key }): [string, GroupHelp][] => [[key, { description, epilogue: info['x-forge-epilogue'] }]])
                .valueOr([])
            })
            .valueOr([])
        ),
    )

    const fromEnrichment = Object.entries(groups.valueOr({})).flatMap(([path, help]): [string, GroupHelp][] => {
      const { group } = new GroupChain({ names: path.split('.') })

      return group.map(({ key }): [string, GroupHelp][] => [[key, help]]).valueOr([])
    })

    // Later entries win in a Map, so the sources go in lowest first.
    this.byKey = new Map([...fromCommands, ...fromGroupInfo, ...fromEnrichment])
  }
}

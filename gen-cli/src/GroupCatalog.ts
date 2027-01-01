import { GroupChain } from './CommandPlace.ts'
import type { GroupHelp } from './enrichments.ts'

/** Arguments for {@link GroupCatalog}. */
type GroupCatalogArgs = {
  /** The generator enrichment `groups`, by dotted group path. */
  groups: Record<string, GroupHelp>
}

/**
 * The help text of every group (spec R37), by the key of its `GroupPath`,
 * from the generator enrichment `groups`. A group name is matched as a
 * name, so `time_travel` and `time-travel` are the same group. Built once,
 * by the program, and handed down the tree.
 */
export class GroupCatalog {
  byKey: Map<string, GroupHelp>

  constructor({ groups }: GroupCatalogArgs) {
    this.byKey = new Map(
      Object.entries(groups).flatMap(([path, help]): [string, GroupHelp][] => {
        const { group } = new GroupChain({ names: path.split('.') })

        return group.map(({ key }): [string, GroupHelp][] => [[key, help]]).valueOr([])
      }),
    )
  }
}

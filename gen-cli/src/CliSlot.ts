import type { GenerateContextType } from '@skmtc/core/generate'
import { match } from 'ts-pattern'
import { CliGroup } from './CliGroup.ts'
import type { CliParent } from './CliParent.ts'
import { CliProgram } from './CliProgram.ts'
import type { ParentPath } from './CommandPlace.ts'

/** Arguments for {@link CliSlot}. */
type CliSlotArgs = {
  context: GenerateContextType
  /** The group or program the child goes into. */
  parentPath: ParentPath
  /** The child's name on the command line. */
  cliName: string
}

/**
 * A child's reserved name in its parent. The constructor inserts the parent,
 * which builds it when this is its first child, and claims the name.
 *
 * A command or group builds its slot first and its `CliChildRef` last: a
 * clash fails before anything is registered, and a child that fails after
 * the claim is never added.
 */
export class CliSlot {
  parentPath: ParentPath
  parent: CliParent
  cliName: string

  constructor({ context, parentPath, cliName }: CliSlotArgs) {
    this.parentPath = parentPath
    this.cliName = cliName
    this.parent = match(parentPath)
      .returnType<CliParent>()
      .with({ kind: 'program' }, (params) => context.insert<CliProgram, ParentPath>({ projection: CliProgram, params }).toValue())
      .with({ kind: 'group' }, (params) => context.insert<CliGroup, ParentPath>({ projection: CliGroup, params }).toValue())
      .exhaustive()

    this.parent.claim(cliName)
  }
}

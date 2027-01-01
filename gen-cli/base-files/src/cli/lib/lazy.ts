/**
 * Top-level commands that load on demand (spec R42). Adapted from cf's
 * `src/lib/lazy-command.ts` (github.com/cloudflare/cf, packages/cli).
 *
 * commander has no async builders, so the program adds the called child
 * before it parses.
 */
import { Command } from 'commander'

/** One top-level command or group, as the generated root index adds it. */
export type LazyChild = {
  /** Its name on the command line. */
  name: string
  /** Its line in the root's help. */
  summary: string
  /** Whether the root's help leaves it out. It stays callable. */
  hidden: boolean
  /** Imports its module and returns the command. */
  load: () => Promise<Command>
}

/** The root command. Its children are added by name, and one is loaded only when the arguments call it. */
export class LazyProgram extends Command {
  #children: LazyChild[] = []

  addLazyChild(child: LazyChild): this {
    this.#children.push(child)

    return this
  }

  /**
   * Add the children before the program parses `args`: the child the
   * arguments call, loaded, and each other child as its name and help line
   * only. So `acme --help` loads no child module, and `acme widgets list`
   * loads only `widgets`. The root's own options are parsed first, so an
   * option value that equals a name (`--account widgets`) is not taken for
   * it. `help <name>` loads `<name>`.
   */
  async loadCalled(args: string[]): Promise<void> {
    const [first, second] = this.parseOptions(args).operands
    const called = first === 'help' ? second : first

    for (const child of this.#children) {
      if (child.name === called) {
        this.addCommand(await child.load(), { hidden: child.hidden })
      } else {
        this.command(child.name, { hidden: child.hidden }).description(child.summary)
      }
    }
  }
}

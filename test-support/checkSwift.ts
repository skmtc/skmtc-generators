// deno-lint-ignore-file skmtc/runtime-discipline -- test code, never run by the worker: it writes a run's artifacts to disk and runs swiftc over them
import { dirname, join } from '@std/path'

type CheckSwiftArgs = {
  /** A run's artifacts, keyed by path from the root of the project. */
  artifacts: Record<string, string>
  /** Folders of hand-written files. Each `.swift` file in them is compiled with the artifacts. */
  baseFiles?: URL[]
}

const SETUP =
  'Install Swift 5.9 or later (https://www.swift.org/install, or Xcode on macOS), and put `swiftc` on the PATH.'

type RunResult = {
  code: number
  /** `stdout`, then stderr: what a failure shows. */
  output: string
}

const run = async (args: string[], cwd: string): Promise<RunResult> => {
  try {
    const result = await new Deno.Command('swiftc', {
      args,
      cwd,
      env: { NO_COLOR: '1' },
      stdout: 'piped',
      stderr: 'piped'
    }).output()

    const decoder = new TextDecoder()

    return {
      code: result.code,
      output: `${decoder.decode(result.stdout)}${decoder.decode(result.stderr)}`
    }
  } catch (error) {
    if (error instanceof Deno.errors.NotFound) {
      throw new Error(`\`swiftc\` is not on the PATH. ${SETUP}`, { cause: error })
    }

    throw error
  }
}

/**
 * Write a run's artifacts to a folder of their own, with the
 * hand-written files beside them, then run `swiftc -typecheck` over all
 * of them as one module. The compiler checks each file against the
 * others, and writes no binary.
 *
 * Returns what failed, so a passing run is `[]`. Throws when `swiftc` is
 * missing: a check that cannot run must not pass.
 *
 * Needs write, and `run=swiftc`, which the default test tasks do not
 * grant: call it from a `test:typecheck` task.
 */
export const checkSwift = async ({ artifacts, baseFiles = [] }: CheckSwiftArgs): Promise<string[]> => {
  const root = await Deno.makeTempDir({ prefix: 'skmtc-generated-' })

  try {
    const sources = new Map(Object.keys(artifacts).toSorted().map(path => [path, artifacts[path]]))

    for (const folder of baseFiles) {
      for await (const entry of Deno.readDir(folder)) {
        if (entry.isFile && entry.name.endsWith('.swift')) {
          sources.set(
            join('base-files', entry.name),
            await Deno.readTextFile(new URL(entry.name, folder))
          )
        }
      }
    }

    for (const [path, source] of sources) {
      const target = join(root, path)
      await Deno.mkdir(dirname(target), { recursive: true })
      await Deno.writeTextFile(target, source)
    }

    const result = await run(['-typecheck', ...sources.keys()], root)

    return result.code === 0 ? [] : [`swiftc -typecheck failed:\n${result.output}`]
  } finally {
    await Deno.remove(root, { recursive: true })
  }
}

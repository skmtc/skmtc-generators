// deno-lint-ignore-file skmtc/runtime-discipline -- test code, never run by the worker: it writes a run's artifacts to disk and runs swiftc over them
import { dirname, join } from '@std/path'

type CheckSwiftArgs = {
  /** A run's artifacts, keyed by path from the root of the project. */
  artifacts: Record<string, string>
  /** Folders of hand-written files. Each `.swift` file in them is compiled with the artifacts. */
  baseFiles?: URL[]
}

type RunSwiftArgs = CheckSwiftArgs & {
  /** The program: a Swift file with statements at the top level. It ends with a status of 0 when each of its checks holds. */
  main: URL
}

const SETUP =
  'Install Swift 5.9 or later (https://www.swift.org/install, or Xcode on macOS), and put `swiftc` on the PATH.'

type RunResult = {
  code: number
  /** `stdout`, then stderr: what a failure shows. */
  output: string
}

const run = async (args: string[], cwd: string, command = 'swiftc'): Promise<RunResult> => {
  try {
    const result = await new Deno.Command(command, {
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

/** The artifacts and the hand-written files of a module, by the path of each from the root of a folder. */
const toSources = async ({ artifacts, baseFiles = [] }: CheckSwiftArgs): Promise<Map<string, string>> => {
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

  return sources
}

const writeSources = async (root: string, sources: Map<string, string>): Promise<void> => {
  for (const [path, source] of sources) {
    const target = join(root, path)
    await Deno.mkdir(dirname(target), { recursive: true })
    await Deno.writeTextFile(target, source)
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
export const checkSwift = async (args: CheckSwiftArgs): Promise<string[]> => {
  const root = await Deno.makeTempDir({ prefix: 'skmtc-generated-' })

  try {
    const sources = await toSources(args)

    await writeSources(root, sources)

    const result = await run(['-typecheck', ...sources.keys()], root)

    return result.code === 0 ? [] : [`swiftc -typecheck failed:\n${result.output}`]
  } finally {
    await Deno.remove(root, { recursive: true })
  }
}

/**
 * Compile a run's artifacts and the hand-written files with a program,
 * and run the program. `swiftc -typecheck` accepts a client that sends a
 * wrong request. The program checks what the code does.
 *
 * Returns what failed, so a passing run is `[]`: the output of the
 * compiler, or the output of a program that ends with another status
 * than 0.
 *
 * Needs write and `run`: the program is a file in a temporary folder, so
 * no list of names can allow it.
 */
export const runSwift = async ({ main, ...args }: RunSwiftArgs): Promise<string[]> => {
  const root = await Deno.makeTempDir({ prefix: 'skmtc-generated-' })

  try {
    const sources = await toSources(args)

    // Swift runs the statements of the file named `main.swift`.
    sources.set('main.swift', await Deno.readTextFile(main))

    await writeSources(root, sources)

    const compiled = await run(['-o', 'program', ...sources.keys()], root)

    if (compiled.code !== 0) {
      return [`swiftc failed:\n${compiled.output}`]
    }

    const result = await run([], root, join(root, 'program'))

    return result.code === 0 ? [] : [`The program failed:\n${result.output}`]
  } finally {
    await Deno.remove(root, { recursive: true })
  }
}

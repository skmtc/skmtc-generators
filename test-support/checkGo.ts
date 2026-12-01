// deno-lint-ignore-file skmtc/runtime-discipline -- test code, never run by the worker: it writes a run's artifacts to disk and runs go over them
import { basename, dirname, join } from '@std/path'

type CheckGoArgs = {
  /** The folder of the Go package that the artifacts make, as `settings.basePath` names it. */
  name: string
  /** A run's artifacts, keyed by path from the root of the module. */
  artifacts: Record<string, string>
  /** Folders of hand-written files. Each `.go` file in them goes into the folder of the package. */
  baseFiles?: URL[]
  /** A `_test.go` file that goes into the folder of the package, and that `go test` runs. */
  test?: URL
}

type RunArgs = {
  args: string[]
  cwd: string
}

const SETUP = 'Install Go 1.24 or later (https://go.dev/dl), and put `go` on the PATH.'

/** The module that holds the package. A dependency of a hand-written file is added by `go mod tidy`. */
const GO_MOD = `module example.com/sdk

go 1.24
`

type RunResult = {
  code: number
  /** `stdout`, then stderr: what a failure shows. */
  output: string
}

const run = async ({ args, cwd }: RunArgs): Promise<RunResult> => {
  try {
    const result = await new Deno.Command('go', {
      args,
      cwd,
      env: { NO_COLOR: '1', LD_LIBRARY_PATH: '' },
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
      throw new Error(`\`go\` is not on the PATH. ${SETUP}`, { cause: error })
    }

    throw error
  }
}

/**
 * Write a run's artifacts to a Go module of their own, with the
 * hand-written files beside them, then:
 *
 * - run `go mod tidy`, which gets each package that a file imports;
 * - run `go vet`, which compiles the package and reports what the
 *   compiler accepts and should not;
 * - run `go test`, when there is a `test` file.
 *
 * Returns what failed, so a passing run is `[]`. Throws when `go` is
 * missing: a check that cannot run must not pass.
 *
 * Needs write, and `run=go`, which the default test tasks do not grant:
 * call it from a `test:typecheck` task. `go mod tidy` needs the network
 * the first time a module is not in the module cache.
 */
export const checkGo = async (
  { name, artifacts, baseFiles = [], test }: CheckGoArgs
): Promise<string[]> => {
  const root = await Deno.makeTempDir({ prefix: 'skmtc-generated-' })

  try {
    const sources = new Map(
      Object.keys(artifacts).toSorted().map(path => [path, artifacts[path]])
    )

    for (const folder of baseFiles) {
      for await (const entry of Deno.readDir(folder)) {
        if (entry.isFile && entry.name.endsWith('.go')) {
          sources.set(join(name, entry.name), await Deno.readTextFile(new URL(entry.name, folder)))
        }
      }
    }

    if (test) {
      sources.set(join(name, basename(test.pathname)), await Deno.readTextFile(test))
    }

    sources.set('go.mod', GO_MOD)

    for (const [path, source] of sources) {
      const target = join(root, path)
      await Deno.mkdir(dirname(target), { recursive: true })
      await Deno.writeTextFile(target, source)
    }

    const failures: string[] = []

    // In this order: `go vet` cannot load a package before its imports are in go.mod.
    const commands = [['mod', 'tidy'], ['vet', './...'], ...(test ? [['test', './...']] : [])]

    for (const args of commands) {
      const result = await run({ args, cwd: root })

      if (result.code !== 0) {
        failures.push(`go ${args.join(' ')} failed:\n${result.output}`)
      }
    }

    return failures
  } finally {
    await Deno.remove(root, { recursive: true })
  }
}

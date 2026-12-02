// deno-lint-ignore-file skmtc/runtime-discipline -- test code, never run by the worker: it writes a run's artifacts to disk and runs scala-cli over them
import { dirname, join } from '@std/path'

type CheckScalaArgs = {
  /** A run's artifacts, keyed by path from the root of the project. */
  artifacts: Record<string, string>
  /** A Scala file that goes beside the artifacts, with a `@main` method that `scala-cli run` runs. */
  main?: URL
  /** Folders of hand-written files. Each `.scala` file in them goes into the folder `name`. */
  baseFiles?: URL[]
  /** The folder of the package of the hand-written files, from the root of the project. */
  name?: string
  /** The libraries that the hand-written files read, beside circe. */
  dependencies?: string[]
}

const SETUP =
  'Install Scala CLI 1.5 or later (https://scala-cli.virtuslab.org/install), and put `scala-cli` on the PATH.'

/**
 * The build of the project: the version of Scala, and the libraries that
 * the generated code reads. This file is the one place for their
 * versions. A warning fails the build.
 */
const PROJECT = `//> using scala 3.3.6
//> using dep io.circe::circe-core:0.14.14
//> using dep io.circe::circe-parser:0.14.14
//> using option -Werror
//> using option -deprecation
`

/** sttp client 4, which the SDK of gen-scala-sttp gives its requests to. */
export const STTP_CLIENT = 'com.softwaremill.sttp.client4::core:4.0.13'

type RunResult = {
  code: number
  /** `stdout`, then stderr: what a failure shows. */
  output: string
}

const run = async (args: string[], cwd: string): Promise<RunResult> => {
  try {
    const result = await new Deno.Command('scala-cli', {
      // The compiler runs in this process, and leaves no build server behind.
      args: [...args, '--server=false', '.'],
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
      throw new Error(`\`scala-cli\` is not on the PATH. ${SETUP}`, { cause: error })
    }

    throw error
  }
}

/**
 * Write a run's artifacts to a Scala project of their own, then:
 *
 * - run `scala-cli compile`, which gets the libraries and compiles every file;
 * - run `scala-cli run`, when there is a `main` file.
 *
 * Returns what failed, so a passing run is `[]`. Throws when `scala-cli`
 * is missing: a check that cannot run must not pass.
 *
 * Needs write, and `run=scala-cli`, which the default test tasks do not
 * grant: call it from a `test:typecheck` task. `scala-cli` needs the
 * network the first time, for the compiler and for circe.
 */
export const checkScala = async (
  { artifacts, main, baseFiles = [], name = '', dependencies = [] }: CheckScalaArgs
): Promise<string[]> => {
  const root = await Deno.makeTempDir({ prefix: 'skmtc-generated-' })

  try {
    const sources = new Map(Object.keys(artifacts).toSorted().map(path => [path, artifacts[path]]))

    if (main) {
      sources.set('Main.scala', await Deno.readTextFile(main))
    }

    for (const folder of baseFiles) {
      for await (const entry of Deno.readDir(folder)) {
        if (entry.isFile && entry.name.endsWith('.scala')) {
          sources.set(join(name, entry.name), await Deno.readTextFile(new URL(entry.name, folder)))
        }
      }
    }

    sources.set(
      'project.scala',
      `${PROJECT}${dependencies.map(dependency => `//> using dep ${dependency}\n`).join('')}`
    )

    for (const [path, source] of sources) {
      const target = join(root, path)
      await Deno.mkdir(dirname(target), { recursive: true })
      await Deno.writeTextFile(target, source)
    }

    const failures: string[] = []

    for (const command of ['compile', ...(main ? ['run'] : [])]) {
      const result = await run([command], root)

      if (result.code !== 0) {
        failures.push(`scala-cli ${command} failed:\n${result.output}`)
      }
    }

    return failures
  } finally {
    await Deno.remove(root, { recursive: true })
  }
}

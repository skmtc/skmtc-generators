// deno-lint-ignore-file skmtc/runtime-discipline -- test code, never run by the worker: it writes a run's artifacts to disk and runs kotlinc over them
import { dirname, join } from '@std/path'

type CheckKotlinArgs = {
  /** A run's artifacts, keyed by path from the root of the project. */
  artifacts: Record<string, string>
}

type RunResult = {
  code: number
  /** `stdout`, then stderr: what a failure shows. */
  output: string
}

/** The variable that names the jars the generated code is compiled against. */
const CLASSPATH_VARIABLE = 'KOTLIN_CLASSPATH'

const SETUP =
  'Install Kotlin, 2.4 or later, and a JDK, 17 or later, and put `kotlinc` on the PATH. ' +
  `Set ${CLASSPATH_VARIABLE} to the jackson-annotations, jackson-databind and jackson-core jars (2.18 or later), ` +
  'with `:` between them. The output of gen-kotlin-spring needs the spring-web, spring-core and ' +
  'spring-context jars (6.2 or later) there too.'

const runKotlinc = async (args: string[], cwd: string): Promise<RunResult> => {
  try {
    const result = await new Deno.Command('kotlinc', {
      args,
      cwd,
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
      throw new Error(`\`kotlinc\` is not on the PATH. ${SETUP}`, { cause: error })
    }

    throw error
  }
}

/**
 * Write a run's artifacts to a folder of their own, then compile every
 * `.kt` file with `kotlinc`, with each warning as an error.
 *
 * Returns what failed, so a passing run is `[]`. Throws when `kotlinc` or
 * the classpath is missing: a check that cannot run must not pass.
 *
 * Needs write, and `run=kotlinc`, which the default test tasks do not
 * grant: call it from a `test:typecheck` task.
 */
export const checkKotlin = async ({ artifacts }: CheckKotlinArgs): Promise<string[]> => {
  const classpath = Deno.env.get(CLASSPATH_VARIABLE)

  if (classpath === undefined || classpath === '') {
    throw new Error(`${CLASSPATH_VARIABLE} is not set. ${SETUP}`)
  }

  const root = await Deno.makeTempDir({ prefix: 'skmtc-generated-' })

  try {
    const paths = Object.keys(artifacts)
      .filter(path => path.endsWith('.kt'))
      .toSorted()

    for (const path of paths) {
      const target = join(root, path)
      await Deno.mkdir(dirname(target), { recursive: true })
      await Deno.writeTextFile(target, artifacts[path])
    }

    // An argument file: a large document gives more paths than a command line holds.
    await Deno.writeTextFile(join(root, 'sources.txt'), paths.map(path => `"${path}"`).join('\n'))

    // kotlinc has no flag to check without output, so the classes go to a
    // folder that the `finally` removes.
    const compiled = await runKotlinc(
      ['-Werror', '-d', join(root, 'classes'), '-cp', classpath, '@sources.txt'],
      root
    )

    return compiled.code === 0 ? [] : [`kotlinc failed:\n${compiled.output}`]
  } finally {
    await Deno.remove(root, { recursive: true })
  }
}

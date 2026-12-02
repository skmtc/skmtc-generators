// deno-lint-ignore-file skmtc/runtime-discipline -- test code, never run by the worker: it writes a run's artifacts to disk and runs javac over them
import { dirname, join } from '@std/path'

type CheckJavaArgs = {
  /** A run's artifacts, keyed by path from the root of the project. */
  artifacts: Record<string, string>
}

/** The variable that names the jars the generated code is compiled against. */
const CLASSPATH_VARIABLE = 'JAVA_CLASSPATH'

const SETUP =
  `Install a JDK, 17 or later, and put \`javac\` on the PATH. Set ${CLASSPATH_VARIABLE} to the ` +
  'jackson-annotations, jackson-databind and jackson-core jars (2.15 or later), with `:` between them.'

/**
 * Write a run's artifacts to a folder of their own and compile every
 * `.java` file with `javac --release 17`, with each lint warning on.
 *
 * Returns what failed, so a passing run is `[]`. Throws when `javac` or
 * the classpath is missing: a check that cannot run must not pass.
 *
 * Needs write, and `run=javac`, which the default test tasks do not
 * grant: call it from a `test:typecheck` task.
 */
export const checkJava = async ({ artifacts }: CheckJavaArgs): Promise<string[]> => {
  const classpath = Deno.env.get(CLASSPATH_VARIABLE)

  if (classpath === undefined || classpath === '') {
    throw new Error(`${CLASSPATH_VARIABLE} is not set. ${SETUP}`)
  }

  const root = await Deno.makeTempDir({ prefix: 'skmtc-generated-' })

  try {
    const paths = Object.keys(artifacts).filter(path => path.endsWith('.java')).toSorted()

    for (const path of paths) {
      const target = join(root, path)
      await Deno.mkdir(dirname(target), { recursive: true })
      await Deno.writeTextFile(target, artifacts[path])
    }

    // An argument file: a large document gives more paths than a command line holds.
    await Deno.writeTextFile(join(root, 'sources.txt'), paths.map(path => `"${path}"`).join('\n'))

    const result = await new Deno.Command('javac', {
      args: [
        '--release',
        '17',
        '-encoding',
        'UTF-8',
        '-Xlint:all',
        '-Werror',
        '-proc:none',
        '-d',
        join(root, 'classes'),
        '-cp',
        classpath,
        '@sources.txt'
      ],
      cwd: root,
      stdout: 'piped',
      stderr: 'piped'
    }).output()

    const decoder = new TextDecoder()

    return result.code === 0
      ? []
      : [`javac failed:\n${decoder.decode(result.stdout)}${decoder.decode(result.stderr)}`]
  } catch (error) {
    if (error instanceof Deno.errors.NotFound) {
      throw new Error(`\`javac\` is not on the PATH. ${SETUP}`, { cause: error })
    }

    throw error
  } finally {
    await Deno.remove(root, { recursive: true })
  }
}

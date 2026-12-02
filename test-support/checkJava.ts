// deno-lint-ignore-file skmtc/runtime-discipline -- test code, never run by the worker: it writes a run's artifacts to disk and runs javac and java over them
import { basename, dirname, join } from '@std/path'

type CheckJavaArgs = {
  /** A run's artifacts, keyed by path from the root of the project. */
  artifacts: Record<string, string>
  /**
   * The folder of the Java package that the artifacts make, as
   * `settings.basePath` names it. The hand-written files and the test go
   * into it. Needed with `baseFiles` or `test`.
   */
  name?: string
  /** Folders of hand-written files. Each `.java` file in them goes into the folder of the package. */
  baseFiles?: URL[]
  /**
   * A `.java` file with a `main` method, in the package of the artifacts.
   * It goes into the folder of the package, and `java` runs it after the
   * compile. It fails the check when it exits with another code than 0.
   */
  test?: URL
}

type RunArgs = {
  command: 'javac' | 'java'
  args: string[]
  cwd: string
}

type RunResult = {
  code: number
  /** `stdout`, then stderr: what a failure shows. */
  output: string
}

/** The variable that names the jars the generated code is compiled against. */
const CLASSPATH_VARIABLE = 'JAVA_CLASSPATH'

const SETUP =
  `Install a JDK, 17 or later, and put \`javac\` and \`java\` on the PATH. Set ${CLASSPATH_VARIABLE} to the ` +
  'jackson-annotations, jackson-databind and jackson-core jars (2.15 or later), with `:` between them. ' +
  'A `test` that reads a date needs the jackson-datatype-jsr310 jar there too.'

const run = async ({ command, args, cwd }: RunArgs): Promise<RunResult> => {
  try {
    const result = await new Deno.Command(command, {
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
      throw new Error(`\`${command}\` is not on the PATH. ${SETUP}`, { cause: error })
    }

    throw error
  }
}

/** The `.java` files of a run, with the hand-written files and the test in the folder of the package. */
const toSources = async (
  { artifacts, name = '', baseFiles = [], test }: CheckJavaArgs
): Promise<Map<string, string>> => {
  const sources = new Map(
    Object.keys(artifacts)
      .filter(path => path.endsWith('.java'))
      .toSorted()
      .map(path => [path, artifacts[path]])
  )

  for (const folder of baseFiles) {
    for await (const entry of Deno.readDir(folder)) {
      if (entry.isFile && entry.name.endsWith('.java')) {
        sources.set(join(name, entry.name), await Deno.readTextFile(new URL(entry.name, folder)))
      }
    }
  }

  if (test !== undefined) {
    sources.set(join(name, basename(test.pathname)), await Deno.readTextFile(test))
  }

  return sources
}

/**
 * Write a run's artifacts to a folder of their own, with the hand-written
 * files beside them, then:
 *
 * - compile every `.java` file with `javac --release 17`, with each lint
 *   warning on;
 * - run the `main` of the `test` file with `java`, when there is one.
 *
 * Returns what failed, so a passing run is `[]`. Throws when `javac` or
 * the classpath is missing: a check that cannot run must not pass.
 *
 * Needs write, and `run=javac,java`, which the default test tasks do not
 * grant: call it from a `test:typecheck` task.
 */
export const checkJava = async (args: CheckJavaArgs): Promise<string[]> => {
  const classpath = Deno.env.get(CLASSPATH_VARIABLE)

  if (classpath === undefined || classpath === '') {
    throw new Error(`${CLASSPATH_VARIABLE} is not set. ${SETUP}`)
  }

  const root = await Deno.makeTempDir({ prefix: 'skmtc-generated-' })

  try {
    const sources = await toSources(args)

    for (const [path, content] of sources) {
      const target = join(root, path)
      await Deno.mkdir(dirname(target), { recursive: true })
      await Deno.writeTextFile(target, content)
    }

    // An argument file: a large document gives more paths than a command line holds.
    await Deno.writeTextFile(
      join(root, 'sources.txt'),
      Array.from(sources.keys(), path => `"${path}"`).join('\n')
    )

    const compiled = await run({
      command: 'javac',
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
      cwd: root
    })

    if (compiled.code !== 0) {
      return [`javac failed:\n${compiled.output}`]
    }

    if (args.test === undefined) {
      return []
    }

    // The class of the test has the name of its file, in the package of its folder.
    const main = [
      ...(args.name ?? '').split('/').filter(part => part !== '' && part !== '.'),
      basename(args.test.pathname, '.java')
    ].join('.')

    const tested = await run({
      command: 'java',
      args: ['-cp', `${join(root, 'classes')}:${classpath}`, main],
      cwd: root
    })

    return tested.code === 0 ? [] : [`java ${main} failed:\n${tested.output}`]
  } finally {
    await Deno.remove(root, { recursive: true })
  }
}

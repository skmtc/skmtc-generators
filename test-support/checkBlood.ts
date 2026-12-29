// deno-lint-ignore-file skmtc/runtime-discipline -- test code, never run by the worker: it writes a run's artifacts to disk and runs blood over them
import { basename, dirname, join } from '@std/path'

type CheckBloodArgs = {
  /** The folder of the namespace that the artifacts make, as `settings.basePath` names it. */
  name: string
  /** A run's artifacts, keyed by path from the folder of the package. */
  artifacts: Record<string, string>
  /** `package.blood`, and `package.lock` when the package has dependencies. */
  packageFiles: URL[]
  /** A test file that goes into the folder of the namespace, and that `blood test` runs. */
  test?: URL
}

const SETUP =
  'Install Blood 0.0.26 or later (https://github.com/anomalyco/blood), and put `blood` on the PATH.'

/** The files of the package: a run's artifacts, the package files and the test. */
const toSources = async (
  { name, artifacts, packageFiles, test }: CheckBloodArgs
): Promise<Map<string, string>> => {
  const sources = new Map(Object.entries(artifacts))

  for (const file of packageFiles) {
    sources.set(basename(file.pathname), await Deno.readTextFile(file))
  }

  if (test) {
    sources.set(join(name, basename(test.pathname)), await Deno.readTextFile(test))
  }

  return sources
}

/**
 * Write a run's artifacts to a Blood package of their own, then run
 * `blood check`, which compiles each definition. With a `test` file, it
 * runs `blood test` after that.
 *
 * Returns what failed, so a passing run is `[]`. Throws when `blood` is
 * missing: a check that cannot run must not pass.
 *
 * Needs write, and `run=blood`, which the default test tasks do not grant:
 * call it from a `test:typecheck` task. A package with dependencies needs
 * the network the first time they are not in the cache of Blood.
 */
export const checkBlood = async (args: CheckBloodArgs): Promise<string[]> => {
  const root = await Deno.makeTempDir({ prefix: 'skmtc-generated-' })

  try {
    for (const [path, source] of await toSources(args)) {
      const target = join(root, path)
      await Deno.mkdir(dirname(target), { recursive: true })
      await Deno.writeTextFile(target, source)
    }

    const failures: string[] = []
    const decoder = new TextDecoder()

    for (const verb of ['check', ...(args.test ? ['test'] : [])]) {
      const result = await new Deno.Command('blood', {
        // A database of its own, so that two checks can run at one time.
        args: ['--db', join(root, '.db'), verb],
        cwd: root,
        stdout: 'piped',
        stderr: 'piped'
      }).output()

      if (result.code !== 0) {
        failures.push(
          `blood ${verb} failed:\n${decoder.decode(result.stdout)}${decoder.decode(result.stderr)}`
        )
      }
    }

    return failures
  } catch (error) {
    if (error instanceof Deno.errors.NotFound) {
      throw new Error(`\`blood\` is not on the PATH. ${SETUP}`, { cause: error })
    }

    throw error
  } finally {
    await Deno.remove(root, { recursive: true })
  }
}

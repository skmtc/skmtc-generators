// deno-lint-ignore-file skmtc/runtime-discipline -- test code, never run by the worker: it writes a run's artifacts to disk and runs python and pyright over them
import { basename, dirname, join } from '@std/path'

type CheckPythonArgs = {
  /** The name of the Python package that the artifacts make. */
  name: string
  /** A run's artifacts, keyed by path in the package. */
  artifacts: Record<string, string>
  /** Folders of hand-written modules. Each `.py` file in them goes to the top of the package. */
  baseFiles: URL[]
  /** A script that runs with the folder of the package as its argument, and prints `ok`. */
  script?: URL
}

type RunArgs = {
  command: 'python' | 'pyright'
  args: string[]
  cwd: string
}

const SETUP =
  'Activate a Python 3.12 environment with the packages of test-support/python-requirements.txt (see CLAUDE.md).'

type RunResult = {
  code: number
  stdout: string
  /** `stdout`, then stderr: what a failure shows. */
  output: string
}

const run = async ({ command, args, cwd }: RunArgs): Promise<RunResult> => {
  try {
    const result = await new Deno.Command(command, {
      args,
      cwd,
      // The trap: `actions/setup-python` sets LD_LIBRARY_PATH on Linux, and
      // Deno then starts no command unless `--allow-run` allows all of them.
      // PYTHONUTF8: on Windows, Python 3.12 writes to a pipe in the ANSI code
      // page, and a path such as `C:\Users\José` is then not valid UTF-8.
      env: { NO_COLOR: '1', PYTHONUTF8: '1', LD_LIBRARY_PATH: '' },
      stdout: 'piped',
      stderr: 'piped'
    }).output()

    const decoder = new TextDecoder()
    const stdout = decoder.decode(result.stdout)

    return { code: result.code, stdout, output: `${stdout}${decoder.decode(result.stderr)}` }
  } catch (error) {
    if (error instanceof Deno.errors.NotFound) {
      throw new Error(`\`${command}\` is not on the PATH. ${SETUP}`, { cause: error })
    }

    throw error
  }
}

/** The path of the interpreter that `python` starts, which must have the packages. */
const toInterpreter = async (cwd: string): Promise<string> => {
  const { code, stdout, output } = await run({
    command: 'python',
    args: ['-c', 'import sys, pydantic, httpx; print(sys.executable)'],
    cwd
  })

  if (code !== 0) {
    throw new Error(`\`python\` cannot import pydantic and httpx. ${SETUP}\n${output}`)
  }

  return stdout.trim()
}

/**
 * Write a run's artifacts to a Python package of their own, with an empty
 * `__init__.py` in each folder that has none, then:
 *
 * - import each generated module first, in a process of its own, with each
 *   warning as an error;
 * - run `script`, when there is one;
 * - run pyright on the package and on `script`.
 *
 * Returns what failed, so a passing run is `[]`. Throws when a tool is
 * missing: a check that cannot run must not pass.
 *
 * Needs write, and `run=python,pyright`, which the default test tasks do
 * not grant: call it from a `test:typecheck` task.
 */
// deno-lint-ignore skmtc/complexity -- predates the rule (lint-plugin 0.1.3); split it in its own change
export const checkPython = async ({ name, artifacts, baseFiles, script }: CheckPythonArgs): Promise<string[]> => {
  const root = await Deno.makeTempDir({ prefix: 'skmtc-generated-' })

  try {
    const interpreter = await toInterpreter(root)
    const paths = Object.keys(artifacts).toSorted()
    const sources = new Map(paths.map(path => [join(name, path), artifacts[path]]))

    for (const folder of baseFiles) {
      for await (const entry of Deno.readDir(folder)) {
        // Not a local `.DS_Store` or `__pycache__`.
        if (entry.isFile && entry.name.endsWith('.py')) {
          sources.set(join(name, entry.name), await Deno.readTextFile(new URL(entry.name, folder)))
        }
      }
    }

    const folders = new Set([name])

    for (const path of paths) {
      for (let folder = dirname(join(name, path)); folder !== name; folder = dirname(folder)) {
        folders.add(folder)
      }
    }

    for (const folder of folders) {
      const init = join(folder, '__init__.py')

      // One that the run or `baseFiles` has stays: an empty file in its place
      // would hide its faults.
      if (!sources.has(init)) {
        sources.set(init, '')
      }
    }

    if (script) {
      sources.set(basename(script.pathname), await Deno.readTextFile(script))
    }

    for (const [path, source] of sources) {
      const target = join(root, path)
      await Deno.mkdir(dirname(target), { recursive: true })
      await Deno.writeTextFile(target, source)
    }

    const failures: string[] = []

    // One process for each module: a module of a cycle that reads another
    // model too early throws only when it is the first one loaded.
    for (const path of paths) {
      const module = [name, ...path.replace(/\.py$/, '').split('/')].join('.')
      const load = await run({
        command: 'python',
        args: ['-W', 'error', '-c', `import ${module}`],
        cwd: root
      })

      if (load.code !== 0) {
        failures.push(`importing ${module} first failed:\n${load.output}`)
      }
    }

    if (script) {
      const { code, stdout, output } = await run({
        command: 'python',
        args: [basename(script.pathname), root],
        cwd: root
      })

      if (code !== 0 || stdout.trim() !== 'ok') {
        failures.push(`${basename(script.pathname)} failed:\n${output}`)
      }
    }

    // Without `--pythonpath`, pyright can read another interpreter, which
    // does not have pydantic.
    const check = await run({
      command: 'pyright',
      args: ['--stats', '--pythonpath', interpreter, '.'],
      cwd: root
    })

    // The trap: pyright exits with 0 when it finds no files.
    if (check.code !== 0 || !check.output.includes(`Found ${sources.size} source files`)) {
      failures.push(`pyright on ${sources.size} files failed:\n${check.output}`)
    }

    return failures
  } finally {
    await Deno.remove(root, { recursive: true })
  }
}

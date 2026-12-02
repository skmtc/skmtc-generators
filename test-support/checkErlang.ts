// deno-lint-ignore-file skmtc/runtime-discipline -- test code, never run by the worker: it writes a run's artifacts to disk and runs erlc over them
import { dirname, join } from '@std/path'

type CheckErlangArgs = {
  /** A run's artifacts, keyed by path. Each `.erl` file is one module. */
  artifacts: Record<string, string>
  /**
   * Erlang expressions that `erl` runs after the modules compile, with the
   * modules loaded: `1 = length(order_model:decode(<<"[]">>))`. An
   * expression that fails is a failure of the check.
   */
  evaluate?: string
}

type RunArgs = {
  command: 'erlc' | 'erl'
  args: string[]
  cwd: string
}

const SETUP =
  'Install Erlang/OTP 27 or later (https://www.erlang.org/downloads), and put `erlc` and `erl` on the PATH.'

type RunResult = {
  code: number
  /** `stdout`, then stderr: what a failure shows. */
  output: string
}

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

/**
 * Write a run's artifacts to a folder of their own, then:
 *
 * - compile every `.erl` file with `erlc`. A warning is a failure too:
 *   generated code has no reason for one;
 * - run the `evaluate` expressions with `erl`, when there are any.
 *
 * Returns what failed, so a passing run is `[]`. Throws when `erlc` is
 * missing: a check that cannot run must not pass.
 *
 * Needs write, and `run=erlc,erl`, which the default test tasks do not
 * grant: call it from a `test:typecheck` task.
 */
export const checkErlang = async ({ artifacts, evaluate }: CheckErlangArgs): Promise<string[]> => {
  const root = await Deno.makeTempDir({ prefix: 'skmtc-generated-' })

  try {
    const paths = Object.keys(artifacts).filter(path => path.endsWith('.erl')).toSorted()

    for (const path of paths) {
      const target = join(root, path)
      await Deno.mkdir(dirname(target), { recursive: true })
      await Deno.writeTextFile(target, artifacts[path])
    }

    await Deno.mkdir(join(root, 'ebin'))

    const compiled = await run({ command: 'erlc', args: ['-o', 'ebin', ...paths], cwd: root })

    // `erlc` exits with 0 for a warning, and prints it.
    if (compiled.code !== 0 || compiled.output.trim() !== '') {
      return [`erlc failed:\n${compiled.output}`]
    }

    if (evaluate === undefined) {
      return []
    }

    const evaluated = await run({
      command: 'erl',
      args: ['-noshell', '-pa', 'ebin', '-eval', `${evaluate}, halt().`],
      cwd: root
    })

    return evaluated.code === 0 ? [] : [`erl failed:\n${evaluated.output}`]
  } finally {
    await Deno.remove(root, { recursive: true })
  }
}

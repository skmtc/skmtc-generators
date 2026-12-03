// deno-lint-ignore-file skmtc/runtime-discipline -- test code, never run by the worker: it writes a run's artifacts to disk and runs ruby over them
import { dirname, join } from '@std/path'

type CheckRubyArgs = {
  /** A run's artifacts, keyed by path from the root of the project. */
  artifacts: Record<string, string>
  /**
   * The gems that a hand-written file among the artifacts requires:
   * `['faraday']`. The check loads them first, so their constants are not
   * read as constants of the generated files.
   */
  gems?: string[]
  /**
   * Ruby code that runs after every file is loaded, with the warnings of
   * Ruby on. It reads and writes values of the generated classes.
   */
  script?: string
}

type RunArgs = {
  args: string[]
  cwd: string
}

type RunResult = {
  code: number
  /** `stdout`, then stderr: what a failure shows. */
  output: string
}

const SETUP =
  'Install Ruby 3.2 or later (https://www.ruby-lang.org), and put `ruby` on the PATH. gen-ruby-faraday also needs the gem of Faraday 2: `gem install faraday`.'

/**
 * Loads every file under the folder, then reads each constant of each
 * module that the files made, and of each module inside it. A constant
 * that a file reads from another file is an `autoload`, which loads its
 * file on the first read: a path or a name that is wrong fails here.
 */
const LOAD_ALL = `before = Object.constants

Dir[File.join(__dir__, "**", "*.rb")].sort.each do |file|
  require file unless file == File.expand_path(__FILE__)
end

read = lambda do |namespace|
  next unless namespace.instance_of?(Module)

  namespace.constants.each do |constant|
    value = namespace.const_get(constant)

    # A module of the project is inside the module that holds it.
    read.call(value) if value.is_a?(Module) && value.name.to_s.start_with?("#{namespace.name}::")
  end
end

(Object.constants - before).each do |name|
  # A library that a file requires adds constants too, which are not checked.
  next unless Object.const_source_location(name)&.first&.start_with?(__dir__)

  read.call(Object.const_get(name))
end
`

const run = async ({ args, cwd }: RunArgs): Promise<RunResult> => {
  try {
    const result = await new Deno.Command('ruby', {
      args,
      cwd,
      env: { NO_COLOR: '1' },
      stdout: 'piped',
      stderr: 'piped',
    }).output()

    const decoder = new TextDecoder()

    return {
      code: result.code,
      output: `${decoder.decode(result.stdout)}${
        decoder.decode(result.stderr)
      }`,
    }
  } catch (error) {
    if (error instanceof Deno.errors.NotFound) {
      throw new Error(`\`ruby\` is not on the PATH. ${SETUP}`, { cause: error })
    }

    throw error
  }
}

/**
 * Write a run's artifacts to a folder of their own, then:
 *
 * - run `ruby -wc` on each file, which compiles it and reports each
 *   warning of the compiler;
 * - run a script with `ruby -w` that loads every file, reads every
 *   constant, and then runs `script`.
 *
 * Returns what failed, so a passing run is `[]`. A warning is a failure.
 * Throws when `ruby` is missing: a check that cannot run must not pass.
 *
 * Needs write, and `run=ruby`, which the default test tasks do not
 * grant: call it from a `test:typecheck` task.
 */
export const checkRuby = async (
  { artifacts, gems = [], script = '' }: CheckRubyArgs,
): Promise<string[]> => {
  const root = await Deno.makeTempDir({ prefix: 'skmtc-generated-' })

  try {
    const paths = Object.keys(artifacts).toSorted()

    for (const path of paths) {
      const target = join(root, path)
      await Deno.mkdir(dirname(target), { recursive: true })
      await Deno.writeTextFile(target, artifacts[path])
    }

    const requires = ['json', ...gems].map((gem) => `require ${JSON.stringify(gem)}`).join('\n')

    await Deno.writeTextFile(join(root, 'check.rb'), `${requires}\n\n${LOAD_ALL}\n${script}`)

    const failures: string[] = []

    for (const path of paths) {
      const result = await run({ args: ['-wc', path], cwd: root })

      if (result.code !== 0 || result.output.trim() !== 'Syntax OK') {
        failures.push(`ruby -wc ${path} failed:\n${result.output}`)
      }
    }

    const result = await run({ args: ['-w', 'check.rb'], cwd: root })

    if (result.code !== 0 || result.output.trim() !== '') {
      failures.push(`ruby -w check.rb failed:\n${result.output}`)
    }

    return failures
  } finally {
    await Deno.remove(root, { recursive: true })
  }
}

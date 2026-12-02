/**
 * Compiles the output of one run with the tool of its language, and gives
 * the errors of the tool. A run with no error gives `[]`.
 */
import { walk } from '@std/fs'
import { dirname, join } from '@std/path'
import type { Checker } from './scorecard-setups.ts'

/** The folder a run writes to: `basePath` of the scorecard's runs. */
const OUTPUT_FOLDER = 'out'

type CommandArgs = {
  command: string
  args: string[]
  cwd: string
}

type CommandResult = {
  code: number
  /** `stdout`, then `stderr`. */
  output: string
}

/** Runs a tool. A tool that is not on the `PATH` is an error that names it: a check that cannot run must not pass. */
const run = async ({ command, args, cwd }: CommandArgs): Promise<CommandResult> => {
  try {
    const result = await new Deno.Command(command, {
      args,
      cwd,
      env: { NO_COLOR: '1' },
      stdout: 'piped',
      stderr: 'piped'
    }).output()

    const decoder = new TextDecoder()

    return { code: result.code, output: `${decoder.decode(result.stdout)}${decoder.decode(result.stderr)}` }
  } catch (error) {
    if (error instanceof Deno.errors.NotFound) {
      throw new Error(
        `\`${command}\` is not on the PATH. Install it, or run the scorecard with \`--stages run\`.`,
        { cause: error }
      )
    }

    throw error
  }
}

export type CheckArgs = {
  /** The folder the artifacts are written to. */
  root: string
  /** The paths of the artifacts, from `root`. */
  paths: string[]
  /** What the output imports, for `deno check`. */
  imports: Record<string, string>
}

const checkDeno = async ({ root, paths, imports }: CheckArgs): Promise<string[]> => {
  await Deno.writeTextFile(
    join(root, 'deno.json'),
    JSON.stringify({ imports: { '@/': './out/', ...imports } })
  )

  const { code, output } = await run({
    command: 'deno',
    args: ['check', '--quiet', '--config', 'deno.json', ...paths],
    cwd: root
  })

  return code === 0
    ? []
    : [...output.matchAll(/^(TS\d+) \[ERROR\]: (.*)$/gm)].map(match => `${match[1]} ${match[2]}`)
}

/** A script that imports each module, with each warning as an error, and prints one line for each that fails. */
const toPythonLoader = (modules: string[]): string =>
  [
    'import importlib, sys',
    'failed = 0',
    `for module in ${JSON.stringify(modules)}:`,
    '    try:',
    '        importlib.import_module(module)',
    '    except Exception as error:',
    '        failed += 1',
    "        print('IMPORT ' + type(error).__name__ + ': ' + str(error).splitlines()[0][:200])",
    'sys.exit(1 if failed else 0)',
    ''
  ].join('\n')

const checkPython = async ({ root, paths }: CheckArgs): Promise<string[]> => {
  const folders = new Set(paths.flatMap(path => toParents(dirname(path))))

  for (const folder of folders) {
    await Deno.writeTextFile(join(root, folder, '__init__.py'), '')
  }

  const modules = paths
    .filter(path => path.endsWith('.py'))
    .map(path => path.slice(0, -'.py'.length).replaceAll('/', '.'))

  await Deno.writeTextFile(join(root, '_load.py'), toPythonLoader(modules))

  const interpreter = await run({
    command: 'python',
    args: ['-c', 'import sys; print(sys.executable)'],
    cwd: root
  })
  const load = await run({ command: 'python', args: ['-W', 'error', '_load.py'], cwd: root })
  const types = await run({
    command: 'pyright',
    args: ['--pythonpath', interpreter.output.trim(), 'out'],
    cwd: root
  })

  return [
    ...load.output.split('\n').filter(line => line.startsWith('IMPORT ')),
    ...types.output
      .split('\n')
      .filter(line => line.includes(' - error: '))
      .map(line => `PYRIGHT ${line.slice(line.indexOf(' - error: ') + ' - error: '.length)}`)
  ]
}

/** A folder and each folder above it, up to the root. */
const toParents = (folder: string): string[] =>
  folder === '.' || folder === '/' ? [] : [folder, ...toParents(dirname(folder))]

const checkGo = async ({ root }: CheckArgs): Promise<string[]> => {
  await Deno.writeTextFile(join(root, 'go.mod'), 'module example.com/sdk\n\ngo 1.24\n')

  const { code, output } = await run({ command: 'go', args: ['vet', './...'], cwd: root })

  return code === 0
    ? []
    : output
        .split('\n')
        .filter(line => /\.go:\d+/.test(line))
        .map(line => line.replace(/^.*\.go:\d+:\d+: /, ''))
}

/** The variable with the jars that the Kotlin output needs: `jackson-annotations`, `jackson-databind` and `jackson-core`. */
export const KOTLIN_CLASSPATH = 'SCORECARD_KOTLIN_CLASSPATH'

const checkKotlin = async ({ root, paths }: CheckArgs): Promise<string[]> => {
  const classpath = Deno.env.get(KOTLIN_CLASSPATH)

  if (classpath === undefined) {
    throw new Error(
      `${KOTLIN_CLASSPATH} is not set. Set it to the jackson-annotations, jackson-databind and jackson-core jars, with \`:\` between them, or run the scorecard with \`--stages run\`.`
    )
  }

  const { code, output } = await run({
    command: 'kotlinc',
    args: ['-cp', classpath, '-d', 'build', '-nowarn', ...paths.filter(path => path.endsWith('.kt'))],
    cwd: root
  })

  return code === 0
    ? []
    : output
        .split('\n')
        .filter(line => line.includes('error: '))
        .map(line => line.slice(line.indexOf('error: ') + 'error: '.length))
}

/** The variable with the jars that the Java output needs: `jackson-annotations`, `jackson-databind` and `jackson-core`. */
export const JAVA_CLASSPATH = 'JAVA_CLASSPATH'

/** The `package` line of a Java file. */
const JAVA_PACKAGE_LINE = /^package [^;]+;/m

/**
 * Compiles every `.java` file of the folder of the output, the hand-written files too, as `test:typecheck` does.
 *
 * A hand-written file gets the package of the output, as its first comment tells the person who copies it to do.
 */
const checkJava = async ({ root, paths }: CheckArgs): Promise<string[]> => {
  const classpath = Deno.env.get(JAVA_CLASSPATH)

  if (classpath === undefined) {
    throw new Error(
      `${JAVA_CLASSPATH} is not set. Set it to the jackson-annotations, jackson-databind and jackson-core jars, with \`:\` between them, or run the scorecard with \`--stages run\`.`
    )
  }

  const generated = new Set(paths.map(path => join(root, path)))
  const [first] = paths
  const packageLine = (await Deno.readTextFile(join(root, first))).match(JAVA_PACKAGE_LINE)?.[0]

  const sources: string[] = []

  for await (const entry of walk(join(root, OUTPUT_FOLDER), { exts: ['.java'], includeDirs: false })) {
    sources.push(`"${entry.path}"`)

    if (!generated.has(entry.path) && packageLine !== undefined) {
      const text = await Deno.readTextFile(entry.path)

      await Deno.writeTextFile(entry.path, text.replace(JAVA_PACKAGE_LINE, packageLine))
    }
  }

  // An argument file: a large document gives more paths than a command line holds.
  await Deno.writeTextFile(join(root, 'sources.txt'), sources.toSorted().join('\n'))

  const { code, output } = await run({
    command: 'javac',
    args: [
      '--release', '17', '-encoding', 'UTF-8', '-Xlint:all', '-Werror', '-proc:none',
      '-Xmaxerrs', '1000', '-Xmaxwarns', '1000', '-d', 'build', '-cp', classpath, '@sources.txt'
    ],
    cwd: root
  })

  return code === 0
    ? []
    : output
        .split('\n')
        .filter(line => /\.java:\d+: (error|warning): /.test(line))
        .map(line => line.replace(/^.*\.java:\d+: /, ''))
}

/**
 * A script that compiles each file, then loads each file and reads each
 * constant of the modules that the files made: a constant of another file is
 * an `autoload`, which loads its file on the first read. It prints one line
 * for each file that fails. `ruby -w` writes each warning itself.
 */
const RUBY_LOADER = `require "json"

# An autoload reads a file by its real path, so each file is required by that path.
root = File.realpath(__dir__)
files = Dir[File.join(root, "${OUTPUT_FOLDER}", "**", "*.rb")].sort
failed = false

report = lambda do |kind, error|
  failed = true
  puts "#{kind} #{error.class}: #{error.message.lines.first.to_s.strip[0, 200]}"
end

files.each do |file|
  RubyVM::InstructionSequence.compile_file(file)
rescue SyntaxError => error
  report.call("SYNTAX", error)
end

before = Object.constants

files.each do |file|
  require file
rescue ScriptError, StandardError => error
  report.call("LOAD", error)
end

read = lambda do |namespace|
  next unless namespace.instance_of?(Module)

  namespace.constants.each do |constant|
    value = namespace.const_get(constant)

    # A module of the output is inside the module that holds it.
    read.call(value) if value.is_a?(Module) && value.name.to_s.start_with?("#{namespace.name}::")
  rescue ScriptError, StandardError => error
    report.call("LOAD", error)
  end
end

(Object.constants - before).each do |name|
  next unless Object.const_source_location(name)&.first&.start_with?(root)

  read.call(Object.const_get(name))
end

exit(failed ? 1 : 0)
`

/** The module of the hand-written files of a Ruby generator, and the module of the scorecard's output folder. */
const RUBY_BASE_MODULE = /^module Api$/m
const RUBY_OUTPUT_MODULE = 'module Out'

/**
 * Needs `ruby` 3.2 or later, and the gems that a hand-written file requires
 * (`faraday` for gen-ruby-faraday). A warning of `ruby -w` is an error.
 */
const checkRuby = async ({ root, paths }: CheckArgs): Promise<string[]> => {
  const generated = new Set(paths)

  // A hand-written file names the module `Api`. The output is in the module of its folder.
  for await (const entry of Deno.readDir(join(root, OUTPUT_FOLDER))) {
    const path = join(OUTPUT_FOLDER, entry.name)

    if (entry.isFile && entry.name.endsWith('.rb') && !generated.has(path)) {
      const text = await Deno.readTextFile(join(root, path))

      await Deno.writeTextFile(join(root, path), text.replace(RUBY_BASE_MODULE, RUBY_OUTPUT_MODULE))
    }
  }

  await Deno.writeTextFile(join(root, '_load.rb'), RUBY_LOADER)

  const { output } = await run({ command: 'ruby', args: ['-w', '_load.rb'], cwd: root })

  return output
    .split('\n')
    .filter(line => line.startsWith('SYNTAX ') || line.startsWith('LOAD ') || line.includes(' warning: '))
    .map(line =>
      line.includes(' warning: ') ? `WARNING ${line.slice(line.indexOf(' warning: ') + ' warning: '.length)}` : line
    )
}

const checks: Record<Checker, (args: CheckArgs) => Promise<string[]>> = {
  deno: checkDeno,
  python: checkPython,
  go: checkGo,
  kotlin: checkKotlin,
  java: checkJava
  kotlin: checkKotlin,
  ruby: checkRuby
}

type CompileArgs = {
  checker: Checker
  artifacts: Record<string, string>
  imports: Record<string, string>
  /** A folder of hand-written files that the output imports. They go into the folder of the output. */
  baseFiles: URL | undefined
}

const copyBaseFiles = async (baseFiles: URL, root: string): Promise<void> => {
  for await (const entry of Deno.readDir(baseFiles)) {
    if (entry.isFile) {
      await Deno.copyFile(new URL(entry.name, baseFiles), join(root, OUTPUT_FOLDER, entry.name))
    }
  }
}

/** Writes a run's artifacts to a folder of their own, compiles them, and removes the folder. */
export const compile = async ({
  checker,
  artifacts,
  imports,
  baseFiles
}: CompileArgs): Promise<string[]> => {
  const root = await Deno.makeTempDir({ prefix: 'skmtc-scorecard-' })

  try {
    const paths = Object.keys(artifacts).toSorted()

    for (const path of paths) {
      await Deno.mkdir(dirname(join(root, path)), { recursive: true })
      await Deno.writeTextFile(join(root, path), artifacts[path])
    }

    if (baseFiles !== undefined) {
      await copyBaseFiles(baseFiles, root)
    }

    return await checks[checker]({ root, paths, imports })
  } finally {
    await Deno.remove(root, { recursive: true })
  }
}

/**
 * Compiles the output of one run with the tool of its language, and gives
 * the errors of the tool. A run with no error gives `[]`.
 */
import { walk } from '@std/fs'
import { dirname, join } from '@std/path'
import type { Checker } from './scorecard-setups.ts'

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
      env: { NO_COLOR: '1', DOTNET_CLI_TELEMETRY_OPTOUT: '1', DOTNET_NOLOGO: '1' },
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

/** The folder a run writes to: `basePath` of the scorecard's runs. */
const OUTPUT_FOLDER = 'out'

export type CheckArgs = {
  /** The folder the artifacts are written to. */
  root: string
  /** The paths of the artifacts, from `root`. */
  paths: string[]
  /** What the output imports, for `deno check`. */
  imports: Record<string, string>
  /** Lines of `[dependencies]`, for `cargo check`. */
  crates: string[]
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

/**
 * `erlc` over each module of the output, and over the hand-written modules
 * beside them. A warning is not a fault: only an error of `erlc` is.
 */
const checkErlang = async ({ root }: CheckArgs): Promise<string[]> => {
  const modules: string[] = []

  for await (const entry of Deno.readDir(join(root, OUTPUT_FOLDER))) {
    if (entry.isFile && entry.name.endsWith('.erl')) {
      modules.push(join(OUTPUT_FOLDER, entry.name))
    }
  }

  await Deno.mkdir(join(root, 'ebin'))

  const { code, output } = await run({
    command: 'erlc',
    args: ['-o', 'ebin', ...modules.toSorted()],
    cwd: root
  })

  return code === 0
    ? []
    : output
        .split('\n')
        .filter(line => /\.erl:\d+/.test(line) && !line.includes('Warning: '))
        .map(line => line.replace(/^.*\.erl:\d+:(\d+:)? /, ''))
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

/** The crate that holds the output: its root is `lib.rs`, beside the folder of the output. */
const toCargoToml = (crates: string[]): string => `[package]
name = "sdk"
version = "0.0.1"
edition = "2021"

[lib]
path = "lib.rs"

[dependencies]
serde = { version = "1", features = ["derive"] }
serde_json = "1"
${crates.join('\n')}
`

/**
 * `cargo check` with each warning as an error, as the `test:typecheck` tasks
 * of the Rust generators run it. Each run builds into one folder beside the
 * runs, so that serde and reqwest are compiled once.
 */
const checkRust = async ({ root, crates }: CheckArgs): Promise<string[]> => {
  await Deno.writeTextFile(join(root, 'Cargo.toml'), toCargoToml(crates))
  await Deno.writeTextFile(join(root, 'lib.rs'), `pub mod ${OUTPUT_FOLDER};\n`)

  const result = await new Deno.Command('cargo', {
    args: ['check', '--quiet', '--color', 'never', '--message-format', 'short'],
    cwd: root,
    env: {
      RUSTFLAGS: '-D warnings',
      CARGO_TARGET_DIR: join(dirname(root), 'skmtc-scorecard-cargo-target')
    },
    stdout: 'piped',
    stderr: 'piped'
  })
    .output()
    .catch(error => {
      throw error instanceof Deno.errors.NotFound
        ? new Error('`cargo` is not on the PATH. Install it, or run the scorecard with `--stages run`.', {
            cause: error
          })
        : error
    })

  const errors = new TextDecoder()
    .decode(result.stderr)
    .split('\n')
    .filter(line => /\.rs:\d+:\d+: error/.test(line))
    // A name is in backticks, and a bucket leaves out what is in quotes.
    .map(line => line.replace(/^.*\.rs:\d+:\d+: error(\[E\d+\])?: /, '').replaceAll('`', "'"))

  // A failure with no line of its own, such as a crate that cargo cannot get, is a fault too.
  return result.code === 0 || errors.length > 0 ? errors : ['cargo check failed with no error line']
}

/** The package of the Blood output: its description and its lock, which name the package `http`. */
const BLOOD_PACKAGE = new URL('../gen-blood-http/test/', import.meta.url)

/**
 * `blood check` compiles every definition of the package. The line of an
 * error that names no file, such as the count of the errors, is left out.
 */
const checkBlood = async ({ root }: CheckArgs): Promise<string[]> => {
  for (const file of ['package.blood', 'package.lock']) {
    await Deno.copyFile(new URL(file, BLOOD_PACKAGE), join(root, file))
  }

  const { code, output } = await run({ command: 'blood', args: ['--db', '.db', 'check'], cwd: root })

  const errors = output
    .split('\n')
    .filter(line => line.includes('] rejected '))
    .map(line => line.replace(/^.*\] rejected /, '').replace(/ \([^()]*\) at .*$/, ''))

  return code === 0 || errors.length > 0 ? errors : ['blood check failed with no error line']
}

/**
 * The project of the C# output: a library that the compiler checks as a
 * careful project does. A warning is an error, nullable reference types are
 * on, and the project gives no `using` that a file does not write itself.
 * CS1591 is off: a member with no description in the document has no comment.
 */
const CSHARP_PROJECT = `<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <OutputType>Library</OutputType>
    <TargetFramework>net9.0</TargetFramework>
    <Nullable>enable</Nullable>
    <ImplicitUsings>disable</ImplicitUsings>
    <TreatWarningsAsErrors>true</TreatWarningsAsErrors>
    <GenerateDocumentationFile>true</GenerateDocumentationFile>
    <NoWarn>CS1591</NoWarn>
  </PropertyGroup>
</Project>
`

/** `dotnet build` compiles every `.cs` file under the folder of the project. */
const checkCsharp = async ({ root }: CheckArgs): Promise<string[]> => {
  await Deno.writeTextFile(join(root, 'Generated.csproj'), CSHARP_PROJECT)

  const { code, output } = await run({
    command: 'dotnet',
    args: ['build', '--nologo', '--verbosity', 'quiet'],
    cwd: root
  })

  const errors = [...output.matchAll(/: error (\w+): (.*?)(?: \[[^\]]*\])?$/gm)].map(
    match => `${match[1]} ${match[2]}`
  )

  // A build that fails with no error of the compiler (no SDK, no restore) must not pass.
  return code === 0 ? [] : errors.length > 0 ? errors : [`dotnet build failed with no compiler error`]
}

/**
 * A script that loads each file, with each warning as an error, and then
 * reads the type of each parameter and each result of the loaded classes.
 * PHP resolves the name of a class only when code runs, so a type that no
 * file declares loads with no error. The classes of Guzzle and of PSR-7 are
 * not there: the scorecard does not install them.
 *
 * It prints one line for each fault. A fatal error stops PHP, so it is
 * printed when the script shuts down.
 */
const PHP_LOADER = String.raw`<?php

declare(strict_types=1);

error_reporting(E_ALL);
ini_set('display_errors', '0');

set_error_handler(static function (int $level, string $message, string $file, int $line): bool {
    throw new ErrorException($message, 0, $level, $file, $line);
});

register_shutdown_function(static function (): void {
    $error = error_get_last();

    if ($error !== null) {
        echo 'LOAD ', strtok($error['message'], "\n"), "\n";
    }
});

$failed = false;

foreach (json_decode(file_get_contents(__DIR__ . '/_files.json'), true) as $file) {
    try {
        require_once __DIR__ . '/' . $file;
    } catch (Throwable $error) {
        $failed = true;
        echo 'LOAD ', get_class($error), ': ', strtok($error->getMessage(), "\n"), "\n";
    }
}

$toNames = static function (?ReflectionType $type) use (&$toNames): array {
    return match (true) {
        $type instanceof ReflectionNamedType => $type->isBuiltin() ? [] : [$type->getName()],
        $type instanceof ReflectionUnionType, $type instanceof ReflectionIntersectionType
            => array_merge(...array_map($toNames, $type->getTypes())),
        default => [],
    };
};

$isKnown = static fn (string $name): bool => in_array($name, ['self', 'static'], true)
    || str_starts_with($name, 'GuzzleHttp\\')
    || str_starts_with($name, 'Psr\\')
    || class_exists($name, false)
    || interface_exists($name, false)
    || enum_exists($name, false);

foreach ([...get_declared_classes(), ...get_declared_interfaces()] as $class) {
    $reflection = new ReflectionClass($class);

    if (!str_starts_with((string) $reflection->getFileName(), __DIR__ . '/')) {
        continue;
    }

    foreach ($reflection->getMethods() as $method) {
        $types = [$method->getReturnType(), ...array_map(
            static fn (ReflectionParameter $parameter): ?ReflectionType => $parameter->getType(),
            $method->getParameters(),
        )];

        foreach (array_merge(...array_map($toNames, $types)) as $name) {
            if (!$isKnown($name)) {
                $failed = true;
                echo "TYPE A method names a class that no file declares: '", $name, "' in '", $class, '::', $method->getName(), "'\n";
            }
        }
    }
}

exit($failed ? 1 : 0);
`

/** A line of PHP's output with the file and the line removed: they differ from one document to the next. */
const toPhpFault = (line: string): string =>
  line.replace(/^PHP /, '').replace(/ in \S+\.php(:\d+| on line \d+)$/, '')

/**
 * Parses each file with `php -l`, and then loads them all in one process.
 * PHP 8.3 or later: `php -l` takes more than one file from that version on.
 */
const checkPhp = async ({ root, paths }: CheckArgs): Promise<string[]> => {
  const files: string[] = []

  for await (const entry of Deno.readDir(join(root, OUTPUT_FOLDER))) {
    if (entry.isFile && entry.name.endsWith('.php')) {
      files.push(join(OUTPUT_FOLDER, entry.name))
    }
  }

  const sources = [...new Set([...files.toSorted(), ...paths.filter(path => path.endsWith('.php'))])]

  const lint = await run({
    command: 'php',
    args: ['-d', 'display_errors=stderr', '-d', 'log_errors=0', '-l', ...sources],
    cwd: root
  })

  if (lint.code !== 0) {
    return lint.output
      .split('\n')
      .filter(line => /error: /.test(line))
      .map(line => `LINT ${toPhpFault(line)}`)
  }

  await Deno.writeTextFile(join(root, '_files.json'), JSON.stringify(sources))
  await Deno.writeTextFile(join(root, '_load.php'), PHP_LOADER)

  const load = await run({ command: 'php', args: ['_load.php'], cwd: root })

  const faults = load.output
    .split('\n')
    .filter(line => line.startsWith('LOAD ') || line.startsWith('TYPE '))
    .map(toPhpFault)

  // A script that stops with no line of its own is a fault too: a check that cannot tell must not pass.
  return load.code === 0 || faults.length > 0 ? faults : [`LOAD php stopped with the code ${load.code}`]
}

/** Each `.swift` file in a folder and the folders in it, as a path from `root`. */
const toSwiftFiles = async (root: string, folder: string): Promise<string[]> => {
  const files: string[] = []

  for await (const entry of Deno.readDir(join(root, folder))) {
    const path = join(folder, entry.name)

    if (entry.isDirectory) {
      files.push(...(await toSwiftFiles(root, path)))
    } else if (entry.name.endsWith('.swift')) {
      files.push(path)
    }
  }

  return files.toSorted()
}

/** The output and the hand-written files are one module: `swiftc` checks each file against the others, and writes no binary. */
const checkSwift = async ({ root }: CheckArgs): Promise<string[]> => {
  const { code, output } = await run({
    command: 'swiftc',
    args: ['-typecheck', ...(await toSwiftFiles(root, OUTPUT_FOLDER))],
    cwd: root
  })

  return code === 0
    ? []
    : output
        .split('\n')
        .filter(line => line.includes(': error: '))
        .map(line => line.slice(line.indexOf(': error: ') + ': error: '.length))
}

/**
 * The build of the Scala output: the version of Scala, and the libraries
 * that the generated code and the hand-written client read. A warning
 * fails the build, as in the `test:typecheck` tasks.
 */
const SCALA_PROJECT = `//> using scala 3.3.6
//> using dep io.circe::circe-core:0.14.17
//> using dep io.circe::circe-parser:0.14.17
//> using dep com.softwaremill.sttp.client4::core:4.0.27
//> using option -Werror
//> using option -deprecation
//> using option -color:never
`

/** The `package` line of a Scala file. */
const SCALA_PACKAGE = /^package .*$/m

/**
 * A hand-written Scala file names the package of its project. Here it gets
 * the package of the output, which the folder of the run gives.
 */
const setScalaPackage = async (path: string, packageLine: string): Promise<void> => {
  const source = await Deno.readTextFile(path)

  await Deno.writeTextFile(path, source.replace(SCALA_PACKAGE, packageLine))
}

/** The first line of a compiler message: `-- [E006] Not Found Error: out/Pet.scala:3:22 ---`. */
const SCALA_MESSAGE = /^-- (?:\[E\d+\] )?(.+?): \S+\.scala:\d+:\d+/

/** The line under the source of a message, which marks the place: `  |      ^^^^^`. */
const SCALA_MARK = /^\s*\|\s*\^+\s*$/

/**
 * Each error and warning of the compiler: its kind, and the first line of
 * its text, which follows the line that marks the place.
 */
const toScalaErrors = (output: string): string[] => {
  const lines = output.split('\n')

  return lines.flatMap((line, index) => {
    const kind = line.match(SCALA_MESSAGE)?.[1]

    if (kind === undefined) {
      return []
    }

    const mark = lines.findIndex((next, at) => at > index && SCALA_MARK.test(next))
    const text = mark === -1 ? '' : (lines[mark + 1] ?? '').replace(/^\s*\|\s*/, '')

    return [`${kind}: ${text}`]
  })
}

const checkScala = async ({ root, paths }: CheckArgs): Promise<string[]> => {
  const generated = new Set(paths)
  const first = paths.find(path => path.endsWith('.scala'))
  const packageLine =
    first === undefined ? undefined : (await Deno.readTextFile(join(root, first))).match(SCALA_PACKAGE)?.[0]

  if (packageLine !== undefined) {
    for await (const entry of Deno.readDir(join(root, OUTPUT_FOLDER))) {
      if (entry.isFile && entry.name.endsWith('.scala') && !generated.has(join(OUTPUT_FOLDER, entry.name))) {
        await setScalaPackage(join(root, OUTPUT_FOLDER, entry.name), packageLine)
      }
    }
  }

  await Deno.writeTextFile(join(root, 'project.scala'), SCALA_PROJECT)

  // The compiler runs in this process, and leaves no build server behind.
  const { code, output } = await run({
    command: 'scala-cli',
    args: ['compile', '--server=false', '.'],
    cwd: root
  })

  if (code === 0) {
    return []
  }

  const errors = toScalaErrors(output)

  // A failure with no line that names a file is still a failure.
  return errors.length > 0 ? errors : [output.trim().split('\n').at(-1) ?? 'scala-cli compile failed']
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
  java: checkJava,
  rust: checkRust,
  blood: checkBlood,
  csharp: checkCsharp,
  erlang: checkErlang,
  php: checkPhp,
  swift: checkSwift,
  scala: checkScala,
  ruby: checkRuby
}

type CompileArgs = {
  checker: Checker
  artifacts: Record<string, string>
  imports: Record<string, string>
  /** Folders of hand-written files that the output needs. They go into the folder of the output. */
  baseFiles: URL[]
  /** Lines of `[dependencies]`, for `cargo check`. */
  crates: string[]
}

const copyBaseFiles = async (baseFiles: URL, root: string): Promise<void> => {
  // A generator can write to another folder (`basePath` of its setup), and this one is then not there yet.
  await Deno.mkdir(join(root, OUTPUT_FOLDER), { recursive: true })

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
  baseFiles,
  crates
}: CompileArgs): Promise<string[]> => {
  const root = await Deno.makeTempDir({ prefix: 'skmtc-scorecard-' })

  try {
    const paths = Object.keys(artifacts).toSorted()

    for (const path of paths) {
      await Deno.mkdir(dirname(join(root, path)), { recursive: true })
      await Deno.writeTextFile(join(root, path), artifacts[path])
    }

    for (const folder of baseFiles) {
      await copyBaseFiles(folder, root)
    }

    return await checks[checker]({ root, paths, imports, crates })
  } finally {
    await Deno.remove(root, { recursive: true })
  }
}

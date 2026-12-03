// deno-lint-ignore-file skmtc/runtime-discipline -- test code, never run by the worker: it writes a run's artifacts to disk and runs dotnet over them
import { basename, dirname, join } from '@std/path'

type CheckCsharpArgs = {
  /** A run's artifacts, keyed by path from the root of the project. */
  artifacts: Record<string, string>
  /** Folders of hand-written files. Each `.cs` file in them goes into the project. */
  baseFiles?: URL[]
  /** A file of top-level statements. The project is then a program, and `dotnet run` runs it: an exit code that is not 0 is a failure. */
  program?: URL
}

const SETUP =
  'Install the .NET SDK 9 or later (https://dotnet.microsoft.com/download), and put `dotnet` on the PATH.'

/**
 * The project that holds the artifacts: a library that the compiler
 * checks as a careful project does. A warning stops the build, nullable
 * reference types are on, and the project gives no `using` that a file
 * does not write itself. Documentation is on, so the compiler reads each
 * documentation comment. CS1591 is off: a member with no description in
 * the document has no comment.
 */
const toProject = (outputType: 'Library' | 'Exe'): string => `<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <OutputType>${outputType}</OutputType>
    <TargetFramework>net9.0</TargetFramework>
    <Nullable>enable</Nullable>
    <ImplicitUsings>disable</ImplicitUsings>
    <TreatWarningsAsErrors>true</TreatWarningsAsErrors>
    <GenerateDocumentationFile>true</GenerateDocumentationFile>
    <NoWarn>CS1591</NoWarn>
  </PropertyGroup>
</Project>
`

/** The files of the project: a run's artifacts, the hand-written files, the program and the `.csproj`. */
const toSources = async (
  { artifacts, baseFiles = [], program }: CheckCsharpArgs
): Promise<Map<string, string>> => {
  const sources = new Map(Object.keys(artifacts).toSorted().map((path) => [path, artifacts[path]]))

  for (const folder of baseFiles) {
    for await (const entry of Deno.readDir(folder)) {
      if (entry.isFile && entry.name.endsWith('.cs')) {
        sources.set(entry.name, await Deno.readTextFile(new URL(entry.name, folder)))
      }
    }
  }

  if (program) {
    sources.set(basename(program.pathname), await Deno.readTextFile(program))
  }

  sources.set('Generated.csproj', toProject(program ? 'Exe' : 'Library'))

  return sources
}

/**
 * Write a run's artifacts to a C# project of their own, with the
 * hand-written files beside them, then run `dotnet build`, which compiles
 * every file of the folder. With a `program`, run `dotnet run` in its
 * place, which builds the project and then runs the program.
 *
 * Returns what failed, so a passing run is `[]`. Throws when `dotnet` is
 * missing: a check that cannot run must not pass.
 *
 * Needs write, and `run=dotnet`, which the default test tasks do not
 * grant: call it from a `test:typecheck` task.
 */
export const checkCsharp = async (args: CheckCsharpArgs): Promise<string[]> => {
  const { program } = args
  const root = await Deno.makeTempDir({ prefix: 'skmtc-generated-' })

  try {
    const sources = await toSources(args)

    const command = program ? 'run' : 'build'

    for (const [path, source] of sources) {
      const target = join(root, path)
      await Deno.mkdir(dirname(target), { recursive: true })
      await Deno.writeTextFile(target, source)
    }

    const result = await new Deno.Command('dotnet', {
      args: [command, '--nologo', '--verbosity', 'quiet'],
      cwd: root,
      env: { NO_COLOR: '1', DOTNET_CLI_TELEMETRY_OPTOUT: '1', DOTNET_NOLOGO: '1' },
      stdout: 'piped',
      stderr: 'piped',
    }).output()

    const decoder = new TextDecoder()

    return result.code === 0
      ? []
      : [`dotnet ${command} failed:\n${decoder.decode(result.stdout)}${decoder.decode(result.stderr)}`]
  } catch (error) {
    if (error instanceof Deno.errors.NotFound) {
      throw new Error(`\`dotnet\` is not on the PATH. ${SETUP}`, { cause: error })
    }

    throw error
  } finally {
    await Deno.remove(root, { recursive: true })
  }
}

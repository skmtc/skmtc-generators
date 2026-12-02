// deno-lint-ignore-file skmtc/runtime-discipline -- test code, never run by the worker: it writes a run's artifacts to disk and runs dotnet over them
import { dirname, join } from '@std/path'

type CheckCsharpArgs = {
  /** A run's artifacts, keyed by path from the root of the project. */
  artifacts: Record<string, string>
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
const PROJECT = `<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <TargetFramework>net9.0</TargetFramework>
    <Nullable>enable</Nullable>
    <ImplicitUsings>disable</ImplicitUsings>
    <TreatWarningsAsErrors>true</TreatWarningsAsErrors>
    <GenerateDocumentationFile>true</GenerateDocumentationFile>
    <NoWarn>CS1591</NoWarn>
  </PropertyGroup>
</Project>
`

/**
 * Write a run's artifacts to a C# project of their own, then run
 * `dotnet build`, which compiles every file of the folder.
 *
 * Returns what failed, so a passing run is `[]`. Throws when `dotnet` is
 * missing: a check that cannot run must not pass.
 *
 * Needs write, and `run=dotnet`, which the default test tasks do not
 * grant: call it from a `test:typecheck` task.
 */
export const checkCsharp = async ({ artifacts }: CheckCsharpArgs): Promise<string[]> => {
  const root = await Deno.makeTempDir({ prefix: 'skmtc-generated-' })

  try {
    const sources = new Map(Object.keys(artifacts).toSorted().map((path) => [path, artifacts[path]]))

    sources.set('Generated.csproj', PROJECT)

    for (const [path, source] of sources) {
      const target = join(root, path)
      await Deno.mkdir(dirname(target), { recursive: true })
      await Deno.writeTextFile(target, source)
    }

    const result = await new Deno.Command('dotnet', {
      args: ['build', '--nologo', '--verbosity', 'quiet'],
      cwd: root,
      env: { NO_COLOR: '1', DOTNET_CLI_TELEMETRY_OPTOUT: '1', DOTNET_NOLOGO: '1' },
      stdout: 'piped',
      stderr: 'piped',
    }).output()

    const decoder = new TextDecoder()

    return result.code === 0
      ? []
      : [`dotnet build failed:\n${decoder.decode(result.stdout)}${decoder.decode(result.stderr)}`]
  } catch (error) {
    if (error instanceof Deno.errors.NotFound) {
      throw new Error(`\`dotnet\` is not on the PATH. ${SETUP}`, { cause: error })
    }

    throw error
  } finally {
    await Deno.remove(root, { recursive: true })
  }
}

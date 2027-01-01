/**
 * A generated CLI written to a temporary project, with the base
 * files and import map, and a way to run `deno` in it.
 */
import { dirname, fromFileUrl, join } from '@std/path'

// The base files of a generated CLI, and its import map: `base-files` in this package.
const cliFiles = fromFileUrl(new URL('../../base-files/', import.meta.url))
// The base files of the SDK that the commands call: those of `@skmtc/gen-sdk`.
const sdkFiles = fromFileUrl(new URL('../../../gen-sdk/base-files/', import.meta.url))

/** The output of one `deno` call in the project. */
export type Output = {
  code: number
  stdout: string
  stderr: string
}

/** The part of the `deno.json` of the base files that the project needs. */
type BaseFilesConfig = {
  imports: Record<string, string>
}

const isBaseFilesConfig = (value: unknown): value is BaseFilesConfig =>
  typeof value === 'object' && value !== null && 'imports' in value

const writeFile = async (path: string, content: string): Promise<void> => {
  await Deno.mkdir(dirname(path), { recursive: true })
  await Deno.writeTextFile(path, content)
}

/** Write `artifacts` to a new temporary project, and return how to run `deno` and the CLI there. */
export const writeProject = async (artifacts: Record<string, string>, prefix: string) => {
  const project = await Deno.makeTempDir({ prefix })

  for (const [path, content] of Object.entries(artifacts)) {
    await writeFile(join(project, path), content)
  }

  // The base files of the CLI, and those of the SDK that its commands call.
  for (const [from, lib] of [[cliFiles, 'src/cli/lib'], [sdkFiles, 'src/sdk/lib']]) {
    for await (const entry of Deno.readDir(join(from, lib))) {
      if (entry.isFile) {
        await writeFile(join(project, lib, entry.name), await Deno.readTextFile(join(from, lib, entry.name)))
      }
    }
  }

  const baseFilesConfig: unknown = JSON.parse(await Deno.readTextFile(join(cliFiles, 'deno.json')))

  if (!isBaseFilesConfig(baseFilesConfig)) {
    throw new Error(`${cliFiles}deno.json has no imports`)
  }

  await writeFile(join(project, 'deno.json'), JSON.stringify({ imports: baseFilesConfig.imports }))
  await writeFile(join(project, 'bin.ts'), await Deno.readTextFile(join(cliFiles, 'src/bin.ts')))

  const deno = async (args: string[], env: Record<string, string> = {}): Promise<Output> => {
    const { code, stdout, stderr } = await new Deno.Command(Deno.execPath(), {
      args,
      env,
      cwd: project,
      stdin: 'null',
      stdout: 'piped',
      stderr: 'piped',
    }).output()

    return { code, stdout: new TextDecoder().decode(stdout), stderr: new TextDecoder().decode(stderr) }
  }

  /** Runs the CLI. `env` adds variables to those of this process. */
  const cli = (args: string[], env: Record<string, string> = {}): Promise<Output> =>
    deno(['run', '--quiet', '--allow-read', '--allow-env', '--allow-net', 'bin.ts', ...args], env)

  return { project, deno, cli }
}

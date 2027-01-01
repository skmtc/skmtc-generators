/**
 * The hand-written files of a `base-files/` folder, as a project has them
 * beside the generated code: keyed by path from the folder, so a file of
 * `base-files/src/sdk/lib/` has a key that starts with `src/sdk/lib/`.
 */
import { walk } from '@std/fs'
import { fromFileUrl, relative } from '@std/path'

/** The base files of this package. */
export const sdkBaseFiles = fromFileUrl(new URL('../base-files/', import.meta.url))

/** The TypeScript files under `src/` of `directory`, with their text. */
export const readBaseFiles = async (directory: string): Promise<Record<string, string>> => {
  const entries = await Array.fromAsync(walk(`${directory}src`, { includeDirs: false, exts: ['.ts'] }))

  const files = await Promise.all(
    entries.map(async ({ path }) => [relative(directory, path).replaceAll('\\', '/'), await Deno.readTextFile(path)]),
  )

  return Object.fromEntries(files)
}

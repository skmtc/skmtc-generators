// deno-lint-ignore-file skmtc/runtime-discipline -- test code, never run by the worker: it reads and writes the output of a run that is in the repository
import { dirname, join, relative } from '@std/path'
import { walk } from '@std/fs'
import { go } from '@skmtc/format/go'
import { localFormatter } from '@skmtc/format/localFormatter'
import { python } from '@skmtc/format/python'
import { typescript } from '@skmtc/format/typescript'

type GoldenArgs = {
  /** A run's artifacts, keyed by path. */
  artifacts: Record<string, string>
  /** The folder in the repository that has the output. */
  directory: string
}

const toPosix = (path: string): string => path.replaceAll('\\', '/')

/** The files of the folder, keyed by path from the folder with forward slashes. */
const readGolden = async (directory: string): Promise<Record<string, string>> => {
  const entries = await Array.fromAsync(walk(directory, { includeDirs: false }))

  const files = await Promise.all(
    entries.map(async ({ path }) => [toPosix(relative(directory, path)), await Deno.readTextFile(path)])
  )

  return Object.fromEntries(files)
}

/**
 * Compare a run's artifacts with the output in the repository. Returns one
 * line for each file that differs, so a run that gives the same output is
 * `[]`. `deno task golden` in the generator's folder writes the output again.
 */
export const checkGolden = async ({ artifacts, directory }: GoldenArgs): Promise<string[]> => {
  const golden = await readGolden(directory)
  const paths = [...new Set([...Object.keys(artifacts), ...Object.keys(golden)])].toSorted()

  return paths.flatMap(path => {
    if (!(path in golden)) {
      return [`${path}: the run writes it, and the repository does not have it`]
    }

    if (!(path in artifacts)) {
      return [`${path}: the repository has it, and the run does not write it`]
    }

    return artifacts[path] === golden[path] ? [] : [`${path}: the content differs`]
  })
}

/** Replace the output in the repository with a run's artifacts. */
export const writeGolden = async ({ artifacts, directory }: GoldenArgs): Promise<void> => {
  await Deno.remove(directory, { recursive: true }).catch(() => undefined)

  for (const [path, content] of Object.entries(artifacts)) {
    const target = join(directory, path)
    await Deno.mkdir(dirname(target), { recursive: true })
    await Deno.writeTextFile(target, content)
  }
}

/**
 * The formatters of `@skmtc/format`, with their default options, as a project
 * gets them from `"format": [{ "formatter": "oxfmt" }, { "formatter": "gofmt" },
 * { "formatter": "ruff" }]`. The extension of a file picks its formatter, and
 * a file of another language stays as it is.
 */
const formatter = localFormatter([typescript(), go(), python()])

/**
 * A run's artifacts, formatted. Exported for the test that formats each file
 * of the output again.
 *
 * @throws {Error} when a formatter refuses a file, with its path and the
 * message: the file would otherwise stay unformatted.
 */
export const toFormatted = async (artifacts: Record<string, string>): Promise<Record<string, string>> => {
  const { files, warnings } = await formatter({ files: artifacts })

  if (warnings.length > 0) {
    throw new Error(warnings.map(({ path, message }) => `${path ?? 'format'}: ${message}`).join('\n'))
  }

  return { ...artifacts, ...files }
}

/**
 * The test of a generator's output for a document: with `GOLDEN=write` it
 * writes the output to the repository, and without it compares the two. Both
 * use the formatted output, and a file that a formatter refuses stops the
 * test before anything is written.
 */
export const toGoldenDifferences = async ({ artifacts, directory }: GoldenArgs): Promise<string[]> => {
  const formatted = { artifacts: await toFormatted(artifacts), directory }

  if (Deno.env.get('GOLDEN') === 'write') {
    await writeGolden(formatted)
  }

  return checkGolden(formatted)
}

/** A part of a file of the output: one function of a file with many. */
type FilePart = {
  /** The path of the file from the folder. */
  file: string
  /** The first line of the part, in full. */
  from: string
  /** The last line of the part, in full: the first such line after `from`. */
  to: string
}

type ReadmeArgs = {
  /** The path of the README that has the block. */
  readme: string
  /** The folder in the repository that has the output. */
  directory: string
  /** What the block shows: a file by its path from the folder, or a part of one. */
  files: (string | FilePart)[]
  /** The language of the code fences, such as `ts`. */
  language: string
}

const START = '<!-- cake-shop:start -->'
const END = '<!-- cake-shop:end -->'
const NOTE = '<!-- `deno task golden` writes this block from the `cake-shop/` folder. Do not edit it. -->'

/**
 * The lines of a file from `from` to `to`.
 *
 * @throws {Error} when the file has no such lines: the block would then show
 * nothing, and the test would pass.
 */
const toPart = (content: string, { file, from, to }: FilePart): string => {
  const lines = content.split('\n')
  const start = lines.indexOf(from)
  const end = lines.indexOf(to, start + 1)

  if (start === -1 || end === -1) {
    throw new Error(`${file} has no part from "${from}" to "${to}"`)
  }

  return lines.slice(start, end + 1).join('\n')
}

/** The block of a README that shows files of the output, with its two markers. */
const toReadmeBlock = async ({ directory, files, language }: ReadmeArgs): Promise<string> => {
  const parts = await Promise.all(
    files.map(async item => {
      const file = typeof item === 'string' ? item : item.file
      const content = await Deno.readTextFile(join(directory, file))
      const shown = typeof item === 'string' ? content.trimEnd() : toPart(content, item)
      const title = typeof item === 'string' ? `\`${file}\`:` : `From \`${file}\`:`

      return `${title}\n\n\`\`\`${language}\n${shown}\n\`\`\``
    })
  )

  return [START, NOTE, ...parts, END].join('\n\n')
}

/**
 * Compare the block of a README with the output in the repository. With
 * `GOLDEN=write` it writes the block first. Returns `[]` when the block
 * shows the files as they are.
 */
export const toReadmeDifferences = async (args: ReadmeArgs): Promise<string[]> => {
  const text = await Deno.readTextFile(args.readme)
  const start = text.indexOf(START)
  const end = text.indexOf(END)

  if (start === -1 || end === -1 || end < start) {
    return [`${args.readme}: no block between ${START} and ${END}`]
  }

  const block = await toReadmeBlock(args)
  const current = text.slice(start, end + END.length)

  if (Deno.env.get('GOLDEN') === 'write' && current !== block) {
    await Deno.writeTextFile(args.readme, `${text.slice(0, start)}${block}${text.slice(end + END.length)}`)

    return []
  }

  return current === block ? [] : [`${args.readme}: the Cake Shop block does not show the output in the repository`]
}

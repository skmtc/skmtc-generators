/**
 * The `docs` command (spec §5.11): reads the docs of the API from skmtc.dev.
 * The generated `@/cli/docs.generated.ts` makes one `DocsProgram`, with one
 * page for each command.
 *
 * The output is the markdown that skmtc.dev serves, with one section added:
 * the command of the page. It is the same on a terminal and in a pipe.
 */
import { Command } from 'commander'
import process from 'node:process'
import { NetworkError } from '@/sdk/lib/errors.ts'
import { EXIT, exitOnCommanderError, UsageError } from './exit.ts'
import { runAction } from './run.ts'

/** The site that serves the pages. `<PREFIX>_DOCS_URL` replaces it. */
const DOCS_SITE = 'https://skmtc.dev'

/** The first word of `docs <METHOD> <path>`. */
const METHODS = ['get', 'put', 'post', 'delete', 'patch', 'head', 'options', 'trace']

/** One command and its page, as the generated index adds it. */
export type DocsPage = {
  /** `cakes create`: the command with its groups. */
  command: string
  /** `POST`. */
  method: string
  /** `/cakes/{cakeId}`: the path template. */
  path: string
  /** `cakes/:cakeId/post`: the key of the page on skmtc.dev. */
  page: string
  /** The command's line in a list. */
  summary: string
  /** Whether a list leaves the command out. Its page can still be read. */
  hidden: boolean
  /** Imports the module of the command and returns it. */
  load: () => Promise<Command>
}

/** What the document and the `docs` setting give the command. */
export type DocsProgramArgs = {
  /** The program's name on the command line. */
  bin: string
  /** `acme/cake-shop`: the account and the API on skmtc.dev. */
  api: string
  /** The revision whose pages the command reads. The latest pages when it is not given. */
  revision?: string
  /** `<PREFIX>` of the variable that replaces the site. */
  envPrefix: string
}

/** The options of one `docs` call. */
type DocsOptions = {
  outline?: boolean
  section?: string
}

/** One `## ` section of a page: its heading, and its lines with the heading line first. */
export type Section = {
  heading: string
  lines: string[]
}

/** A page in parts: the lines above the first `## ` heading, then each section. */
export type PageParts = {
  head: string[]
  sections: Section[]
}

/**
 * The fence that is open after `line`: `''` for none, else the run of
 * backticks or tildes that opened it. The rules follow CommonMark. A fence
 * opens with three or more of one character, and the line of a backtick
 * fence has no other backtick. It closes with a run of the same character
 * that is at least as long, with no text after it. The indent of a fence is
 * not read, so a fence in a list item opens and closes one too.
 */
const toOpenFence = (fence: string, line: string): string => {
  // A fence can also open after the marker of a list item, and then it closes after the indent of that item.
  const marker = /^\s*(?:(?:[-*+]|\d+[.)])\s+)?(`{3,}|~{3,})(.*)$/.exec(line)

  if (marker === null) {
    return fence
  }

  const [, run, rest] = marker

  if (fence === '') {
    return run.startsWith('`') && rest.includes('`') ? '' : run
  }

  return run[0] === fence[0] && run.length >= fence.length && rest.trim() === '' ? '' : fence
}

/**
 * The parts of a page. A `## ` line inside a fenced code block is not a
 * heading. A heading is kept with no backticks, so that it can be typed in a
 * shell: ``Response `200` `` is `Response 200`.
 */
export const toPageParts = (markdown: string): PageParts =>
  // A page can have lines that end in CRLF: the description of an operation is as the document has it.
  markdown.split(/\r?\n/).reduce<PageScan>(
    ({ head, sections, fence }, line) => {
      const open = toOpenFence(fence, line)
      const heading = fence === '' && open === '' ? /^## (.+)$/.exec(line) : null
      const last = sections.at(-1)

      if (heading !== null) {
        const section = { heading: heading[1].replaceAll('`', '').trim(), lines: [line] }

        return { head, sections: [...sections, section], fence: open }
      }

      if (last === undefined) {
        return { head: [...head, line], sections, fence: open }
      }

      return { head, sections: [...sections.slice(0, -1), { ...last, lines: [...last.lines, line] }], fence: open }
    },
    { head: [], sections: [], fence: '' },
  )

/** The parts read so far, and the fence that is open before the next line: `''` for none. */
type PageScan = PageParts & {
  fence: string
}

/** Arguments for {@link toCommandSection}. */
type ToCommandSectionArgs = {
  bin: string
  /** `cakes create`. */
  command: string
  /** The usage of the command, as commander gives it: `[options] <cake-id>`. */
  usage: string
}

/** The section that the CLI adds to a page: the command that runs the operation. */
export const toCommandSection = ({ bin, command, usage }: ToCommandSectionArgs): Section => ({
  heading: 'Command',
  lines: [
    '## Command',
    '',
    `    ${bin} ${command} ${usage}`.trimEnd(),
    '',
    `Options: \`${bin} ${command} --help\`. The request as JSON: \`${bin} ${command} --schema\`.`,
    '',
  ],
})

/** Whether `heading` starts with `text`, in any letter case. A backtick in `text` does not count. */
const startsWith = (heading: string, text: string): boolean =>
  heading.toLowerCase().startsWith(text.replaceAll('`', '').trim().toLowerCase())

/** Each character that changes how an address parses, escaped. The rule is the hub's `safeKey`. */
const toSafeKey = (key: string): string => key.replace(/[%?#$\s\\]/g, (character) => encodeURIComponent(character))

/** The commander `Command` of `docs`. */
export class DocsProgram extends Command {
  #pages: DocsPage[] = []
  #bin: string
  #api: string
  #revision: string | undefined
  #envPrefix: string

  constructor({ bin, api, revision, envPrefix }: DocsProgramArgs) {
    super('docs')

    this.#bin = bin
    this.#api = api
    this.#revision = revision
    this.#envPrefix = envPrefix

    this.description('Read the docs of the API')
      .argument('[target...]', 'A command, a group of commands, or a method and a path')
      .option('--outline', 'Print the headings of the page.')
      .option('--section <heading>', 'Print one section of the page, by the start of its heading.')
      .addHelpText(
        'after',
        `Examples:\n  ${bin} docs <command>\n  ${bin} docs GET /path\n  ${bin} docs <command> --outline`,
      )
      .exitOverride(exitOnCommanderError)
      .action((target: string[], options: DocsOptions) => runAction(() => this.#read(target, options)))
  }

  /** Adds the page of one command. */
  addPage(page: DocsPage): this {
    this.#pages.push(page)

    return this
  }

  /** `https://skmtc.dev/acme/apis/cake-shop`: the address of the API, with no `/` at its end. */
  get #apiAddress(): string {
    const [account, slug] = this.#api.split('/')

    return `${this.#site}/${account}/apis/${slug}`
  }

  /** `https://skmtc.dev`, or the site that `<PREFIX>_DOCS_URL` names, with no `/` at its end. */
  get #site(): string {
    return (process.env[`${this.#envPrefix}_DOCS_URL`] ?? DOCS_SITE).replace(/\/+$/, '')
  }

  async #read(target: string[], options: DocsOptions): Promise<void> {
    if (target.length === 0) {
      return await this.#print({ address: `${this.#apiAddress}.md`, options, target: '' })
    }

    const page = this.#findPage(target)

    if (page !== undefined) {
      const revision = this.#revision === undefined ? '' : `/revisions/${this.#revision}`
      const address = `${this.#apiAddress}${revision}/docs/${toSafeKey(page.page)}.md`

      return await this.#print({ address, options, target: target.join(' '), page })
    }

    const group = target.join(' ')
    const members = this.#pages.filter(({ command, hidden }) => command.startsWith(`${group} `) && !hidden)

    if (members.length === 0) {
      throw new UsageError(this.#unknownTarget(group))
    }

    process.stdout.write(`${this.#toList(members)}\n`)
  }

  /**
   * The page of a command path, else of a method and a path template. A
   * command comes first, so `docs options list` reads the command
   * `options list`. An operation can be more than one command: the first
   * one that is not hidden gives the page, else the first.
   */
  #findPage(target: string[]): DocsPage | undefined {
    const command = target.join(' ')
    const byCommand = this.#pages.find((page) => page.command === command)
    const [first, second] = target

    if (byCommand !== undefined || target.length !== 2 || !METHODS.includes(first.toLowerCase())) {
      return byCommand
    }

    const ofOperation = this.#pages.filter(({ method, path }) => method === first.toUpperCase() && path === second)

    return ofOperation.find(({ hidden }) => !hidden) ?? ofOperation[0]
  }

  /** Each page on two lines: its summary and operation, then its docs command. */
  #toList(pages: DocsPage[]): string {
    return pages
      .map(({ summary, method, path, command }) =>
        `${`${summary}  ${method} ${path}`.trim()}\n  ${this.#bin} docs ${command}`
      )
      .join('\n')
  }

  #unknownTarget(target: string): string {
    const [word] = target.split(' ')
    const near = this.#pages.find(({ command, hidden }) => !hidden && command.split(' ')[0] === word)
    const hint = near === undefined ? `Run: ${this.#bin} --help` : `Did you mean: ${this.#bin} docs ${near.command}`

    return `'${target}' is not a command, a group, or a method and a path of this program. ${hint}`
  }

  async #print({ address, options, target, page }: PrintArgs): Promise<void> {
    // No answer, or an answer that stops before its end.
    const noResponse = (error: unknown): never => {
      throw new NetworkError(`No response from ${address}: ${error instanceof Error ? error.message : String(error)}`)
    }
    const response = await fetch(address, { headers: { accept: 'text/markdown' } }).catch(noResponse)
    const body = await response.text().catch(noResponse)
    // The site sends the page of an API that has a new name to the overview of the API, which is not the page of the
    // command. It sends the page of an operation that moved to its new page, which is.
    // The part of the address after the site counts: the site itself can have `/docs/` in its own path.
    const site = new URL(this.#site).pathname.length
    const elsewhere = page !== undefined && !new URL(response.url).pathname.slice(site).includes('/docs/')

    if (!response.ok || elsewhere) {
      process.stderr.write(
        response.ok ? `${address} is not there. The site sent ${response.url}\n` : `${body.trimEnd()}\n`,
      )
      process.exitCode = EXIT.api

      return
    }

    const parts = toPageParts(body.trimEnd())
    const sections = page === undefined ? parts.sections : [await this.#toCommandSection(page), ...parts.sections]

    process.stdout.write(`${this.#toOutput({ head: parts.head, sections }, options, target)}\n`)
  }

  async #toCommandSection(page: DocsPage): Promise<Section> {
    const command = await page.load()

    return toCommandSection({ bin: this.#bin, command: page.command, usage: command.usage() })
  }

  #toOutput({ head, sections }: PageParts, { outline, section }: DocsOptions, target: string): string {
    if (section !== undefined) {
      const found = sections.find(({ heading }) => startsWith(heading, section))

      if (found === undefined) {
        const headings = sections.map(({ heading }) => `  ${heading}`).join('\n')

        throw new UsageError(`The page has no section '${section}'. Its sections:\n${headings}`)
      }

      return found.lines.join('\n').trimEnd()
    }

    if (outline === true) {
      const command = `${this.#bin} docs ${target}`.trimEnd()

      return [...sections.map(({ heading }) => heading), `Read one: ${command} --section "<heading>"`].join('\n')
    }

    return [...head, ...sections.flatMap(({ lines }) => lines)].join('\n').trimEnd()
  }
}

/** Arguments for `#print`. */
type PrintArgs = {
  address: string
  options: DocsOptions
  /** The target as it was typed, for the hint of `--outline`. `''` for the overview. */
  target: string
  /** The page of a command. Not given for the overview, which has no command. */
  page?: DocsPage
}

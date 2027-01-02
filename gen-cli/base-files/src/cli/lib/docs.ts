/**
 * The `docs` command (spec §5.11): reads the docs of the API from skmtc.dev.
 * The generated `@/cli/docs.generated.ts` makes one `DocsProgram`, with one
 * page for each command.
 *
 * The output is the markdown that skmtc.dev serves, with one section added:
 * the command of the page. A pipe gets that markdown as it is.
 *
 * At a terminal (spec R57 to R59) a page has styles and opens in the pager,
 * and `docs` with no target opens a search box. `--plain` gives the output
 * of a pipe.
 *
 * `docs search <query>` finds the commands for a job: first in the summaries
 * and the names of the commands, with no request, then in the search of the
 * hub.
 */
import { autocomplete, isCancel } from '@clack/prompts'
import { Command } from 'commander'
import { spawn } from 'node:child_process'
import process from 'node:process'
import { NetworkError } from '@/sdk/lib/errors.ts'
import { toOpenFence, toStyled } from './docs-styles.ts'
import { CancelledError, EXIT, exitOnCommanderError, UsageError } from './exit.ts'
import { isNonInteractiveOrCI } from './interactive.ts'
import { printJson } from './output.ts'
import { runAction } from './run.ts'

/** The site that serves the pages. `<PREFIX>_DOCS_URL` replaces it. */
const DOCS_SITE = 'https://skmtc.dev'

/** The host of the hub's API, which has the search. `<PREFIX>_DOCS_API_URL` replaces it. */
const DOCS_API = 'https://api.skmtc.dev'

/** The pager of a page that is longer than the terminal, when `PAGER` names none. `-R` keeps the styles. */
const PAGER = 'less -R'

/** The most commands that the search box shows at one time. */
const BOX_ROWS = 10

/** The most results that `docs search` prints when `--limit` is not given. */
const SEARCH_LIMIT = 10

/** How long `docs search` waits for the hub. After it, the results are those that need no request. */
const SEARCH_TIMEOUT_MS = 10_000

/** The children of `docs`. A command of the API whose first word is one of them is typed after `--`. */
const CHILDREN = ['search']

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
  plain?: boolean
}

/** The options of one `docs search` call. */
type SearchOptions = {
  /** As it was typed: commander does not read a number. */
  limit: string
  json?: boolean
}

/** One result of `docs search`, as `--json` prints it. */
export type SearchResult = {
  /** `orders cancel`. */
  command: string
  method: string
  path: string
  summary: string
  /** `cake-shop docs orders cancel`: the command that prints the page. */
  docs: string
  /** The address of the page. */
  url: string
}

/** The method and the path of one result of the hub's search. */
type Operation = {
  method: string
  path: string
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

/** The words of a text: each run of letters and digits, in lower case. */
const toWords = (text: string): string[] => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []

/** A title as it compares: in lower case, with no full stop at its end. */
const toTitle = (text: string): string => text.trim().toLowerCase().replace(/\.$/, '')

/** How {@link toLocalMatches} reads a query. */
type LocalMatchOptions = {
  /** The query is being typed (the search box), so its last word can be the start of a word. */
  typing?: boolean
}

/**
 * The pages that match a query with no request, hidden ones left out
 * (spec R54). First each page whose summary is the query. Then each page
 * where each word of the query is a word of the summary or of the command:
 * a shorter summary comes first, and equal ones keep the order of the index.
 */
export const toLocalMatches = (pages: DocsPage[], query: string, { typing }: LocalMatchOptions = {}): DocsPage[] => {
  const shown = pages.filter(({ hidden }) => !hidden)
  const title = toTitle(query)
  const words = toWords(query)
  const titles = shown.filter(({ summary }) => title !== '' && toTitle(summary) === title)
  const hasEachWord = ({ summary, command }: DocsPage): boolean => {
    const own = [...toWords(summary), ...toWords(command)]
    const isOwn = (word: string, index: number): boolean =>
      typing === true && index === words.length - 1 ? own.some((one) => one.startsWith(word)) : own.includes(word)

    return words.length > 0 && words.every(isOwn)
  }
  const byWords = shown.filter((page) => !titles.includes(page) && hasEachWord(page))

  return [...titles, ...byWords.sort((a, b) => a.summary.length - b.summary.length)]
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/**
 * The operations in an answer of the hub's `/v1/search/deep`, in its order.
 * A result with no method or no path is left out: a result can be a schema,
 * and the hub has sent an operation without them.
 */
export const toOperations = (answer: unknown): Operation[] => {
  const items: unknown[] = isRecord(answer) && Array.isArray(answer.items) ? answer.items : []

  return items.flatMap((item) =>
    isRecord(item) && typeof item.method === 'string' && typeof item.path === 'string'
      ? [{ method: item.method.toUpperCase(), path: item.path }]
      : []
  )
}

/**
 * Whether `name` was typed after `--`. It is then a command of the API, and
 * not the child of `docs` with that name. Commander drops the `--` before it
 * finds the child, so this reads the arguments of the process.
 */
const isAfterDashes = (name: string): boolean => {
  // The first one: in `docs search -- search engine`, the second `search` is a word of the query.
  const first = process.argv.indexOf(name)

  return first > 0 && process.argv[first - 1] === '--'
}

/** A command as `docs` takes it: `orders cancel`, and `-- search issues` for a command that a child of `docs` hides. */
const toTarget = (command: string): string => CHILDREN.includes(command.split(' ')[0]) ? `-- ${command}` : command

/**
 * Whether the output is for a person at a terminal (spec R57): stdout and
 * stdin are terminals, this is not CI, and `--plain` is not given. No
 * variable of an agent is read.
 */
const isTerminal = ({ plain }: DocsOptions): boolean => plain !== true && !isNonInteractiveOrCI(process.stdout)

/** The rows that a text takes on a terminal of `columns`: a line that is longer than the terminal takes more than one. */
const toRows = (text: string, columns: number): number =>
  text.split('\n').reduce(
    // deno-lint-ignore no-control-regex
    (rows, line) => rows + Math.max(1, Math.ceil(line.replace(/\x1b\[\d+m/g, '').length / columns)),
    0,
  )

/**
 * Writes `text` to stdout. At a terminal, a text with more lines than the
 * terminal goes to the pager (spec R59): `PAGER`, else `less -R`. Resolves
 * when the pager has closed, and the exit code of the pager is that of the
 * program. When the pager cannot start, the text goes to stdout.
 */
const show = (text: string, terminal: boolean): Promise<void> =>
  new Promise((resolve) => {
    const [command, ...args] = ((process.env.PAGER ?? '').trim() || PAGER).split(/\s+/)

    if (!terminal || toRows(text, process.stdout.columns ?? Infinity) <= (process.stdout.rows ?? Infinity)) {
      process.stdout.write(text)

      return resolve()
    }

    const pager = spawn(command, args, { stdio: ['pipe', 'inherit', 'inherit'] })
    // ctrl+c goes to the pager too, which keeps the terminal. The program must not end before the pager does.
    const ignore = (): void => {}

    process.on('SIGINT', ignore)

    // The pager did not start: no such program.
    pager.once('error', () => {
      // Node also sends `close` then, with a code that is not the pager's.
      pager.removeAllListeners('close')
      process.off('SIGINT', ignore)
      process.stdout.write(text)
      resolve()
    })
    pager.once('close', (code) => {
      process.off('SIGINT', ignore)
      process.exitCode = code ?? process.exitCode
      resolve()
    })
    // A reader who leaves the pager before its end closes this pipe.
    pager.stdin.on('error', () => {})
    pager.stdin.end(text)
  })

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
      .option('--plain', 'Print the page as a pipe gets it: no styles, no pager and no search box.')
      .addHelpText(
        'after',
        `Examples:\n  ${bin} docs <command>\n  ${bin} docs GET /path\n  ${bin} docs <command> --outline\n  ${bin} docs search "<job>"`,
      )
      .exitOverride(exitOnCommanderError)
      // Commander adds a `help` command to a command that has a child. A group of the API can have that name.
      .helpCommand(false)
      .action((target: string[], options: DocsOptions) => runAction(() => this.#read(target, options)))

    // A child, so `docs search` is never the page of a command named `search`. `docs -- search` is.
    this.command('search')
      .description('Find the commands for a job')
      .argument('[query...]', 'The job, or the title of an operation')
      .option('--limit <n>', 'The most results to print.', String(SEARCH_LIMIT))
      .option('--json', 'Print the results as JSON.')
      .action((query: string[], options: SearchOptions) =>
        runAction(() =>
          isAfterDashes('search')
            // The options are those of `docs`: `docs --outline -- search`.
            ? this.#read(['search', ...query], this.opts<DocsOptions>())
            : this.#search(query.join(' ').trim(), options)
        )
      )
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

  /** `https://api.skmtc.dev`, or the host that `<PREFIX>_DOCS_API_URL` names, with no `/` at its end. */
  get #apiHost(): string {
    return (process.env[`${this.#envPrefix}_DOCS_API_URL`] ?? DOCS_API).replace(/\/+$/, '')
  }

  /** The address of the page of a command, in the revision of the `docs` setting. */
  #toPageAddress(page: DocsPage): string {
    const revision = this.#revision === undefined ? '' : `/revisions/${this.#revision}`

    return `${this.#apiAddress}${revision}/docs/${toSafeKey(page.page)}.md`
  }

  async #read(target: string[], options: DocsOptions): Promise<void> {
    const terminal = isTerminal(options)

    if (target.length === 0 && !terminal) {
      return await this.#print({ address: `${this.#apiAddress}.md`, options, target: '' })
    }

    const page = target.length === 0 ? await this.#pick() : this.#findPage(target)

    if (page !== undefined) {
      const typed = target.length === 0 ? page.command : target.join(' ')

      return await this.#print({ address: this.#toPageAddress(page), options, target: typed, page })
    }

    const group = target.join(' ')
    const members = this.#pages.filter(({ command, hidden }) => command.startsWith(`${group} `) && !hidden)

    if (members.length === 0) {
      throw new UsageError(this.#unknownTarget(group))
    }

    await show(`${this.#toList(members)}\n`, terminal)
  }

  /**
   * The search box (spec R57): the commands that are not hidden, and the
   * ranking of `docs search` with no request. A cancel (ctrl+c, esc) exits 130.
   */
  async #pick(): Promise<DocsPage> {
    const shown = this.#pages.filter(({ hidden }) => !hidden)
    const answer = await autocomplete({
      message: `Search the ${this.#bin} docs`,
      maxItems: BOX_ROWS,
      // The box has a filter of its own, which wants the text as one piece of a line. The ranking has filtered already.
      filter: () => true,
      // A function, so the list has the order of the ranking. The box calls it for each key.
      options() {
        const matches = this.userInput.trim() === '' ? shown : toLocalMatches(shown, this.userInput, { typing: true })

        return matches.map(({ command, summary, method, path }) => ({
          value: command,
          label: summary === '' ? command : summary,
          hint: `${command} · ${method} ${path}`,
        }))
      },
    })
    const page = shown.find(({ command }) => command === answer)

    // clack's cancel is a symbol.
    if (isCancel(answer) || page === undefined) {
      throw new CancelledError('Cancelled.')
    }

    return page
  }

  /**
   * The docs command of the operation page at an address of this API, in any
   * of its revisions: `cake-shop docs cakes get`.
   */
  #toDocsCommand(address: string): string | undefined {
    const start = `${this.#apiAddress}/`
    const key = /^(?:revisions\/[^/]+\/)?docs\/([^?#]+?)(?:\.md)?(?:[?#].*)?$/.exec(
      address.startsWith(start) ? address.slice(start.length) : '',
    )
    const ofKey = this.#pages.filter(({ page }) => key !== null && (page === key[1] || toSafeKey(page) === key[1]))
    const page = ofKey.find(({ hidden }) => !hidden) ?? ofKey[0]

    return page === undefined ? undefined : `${this.#bin} docs ${toTarget(page.command)}`
  }

  /**
   * `docs search` (spec R53 to R56). The hub is not asked when the summaries
   * and the names of the commands fill the limit.
   */
  async #search(query: string, { limit: typed, json }: SearchOptions): Promise<void> {
    const limit = Number(typed)

    if (query === '') {
      throw new UsageError(`A search needs a query. Run: ${this.#bin} docs search "<job>"`)
    }

    if (!Number.isInteger(limit) || limit < 1) {
      throw new UsageError(`--limit takes a whole number from 1. It got '${typed}'.`)
    }

    const local = toLocalMatches(this.#pages, query)
    const fromHub = local.length >= limit ? [] : await this.#toHubMatches(query, limit, local)
    const pages = [...local, ...fromHub].slice(0, limit)

    if (pages.length === 0) {
      process.stderr.write(`No results for '${query}'.\n`)
    }

    if (json === true) {
      return printJson(pages.map((page) => this.#toResult(page)))
    }

    if (pages.length > 0) {
      process.stdout.write(`${this.#toList(pages)}\n`)
    }
  }

  /**
   * The pages of the operations that the hub's search finds, in its order,
   * without those in `listed`. A result is the first command of its method
   * and path that is not hidden. A hub that does not answer, or answers with
   * an error, gives none and one line on stderr.
   */
  async #toHubMatches(query: string, limit: number, listed: DocsPage[]): Promise<DocsPage[]> {
    const host = this.#apiHost
    const search = new URLSearchParams({ q: query, api: this.#api, limit: String(limit) })
    const operations = await fetch(`${host}/v1/search/deep?${search}`, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(SEARCH_TIMEOUT_MS),
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`status ${response.status}`)
        }

        const answer: unknown = await response.json()

        return toOperations(answer)
      })
      .catch((error: unknown) => {
        // The message of an answer that is not JSON can have more than one line.
        const [cause] = (error instanceof Error ? error.message : String(error)).split('\n')

        process.stderr.write(
          `No results from the search of ${host}: ${cause}. The results are from the summaries and the names of the commands only.\n`,
        )

        return []
      })

    return operations.reduce<DocsPage[]>((matches, { method, path }) => {
      const page = this.#pages.find((page) => !page.hidden && page.method === method && page.path === path)

      return page === undefined || listed.includes(page) || matches.includes(page) ? matches : [...matches, page]
    }, [])
  }

  #toResult(page: DocsPage): SearchResult {
    const { command, method, path, summary } = page

    return {
      command,
      method,
      path,
      summary,
      docs: `${this.#bin} docs ${toTarget(command)}`,
      url: this.#toPageAddress(page),
    }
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
        `${`${summary}  ${method} ${path}`.trim()}\n  ${this.#bin} docs ${toTarget(command)}`
      )
      .join('\n')
  }

  #unknownTarget(target: string): string {
    const [word] = target.split(' ')
    const near = this.#pages.find(({ command, hidden }) => !hidden && command.split(' ')[0] === word)
    const hint = near === undefined
      ? `Run: ${this.#bin} --help`
      : `Did you mean: ${this.#bin} docs ${toTarget(near.command)}`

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
    const output = this.#toOutput({ head: parts.head, sections }, options, target)

    // The outline is a list of headings to type, so it has no styles and no pager.
    if (!isTerminal(options) || options.outline === true) {
      process.stdout.write(`${output}\n`)

      return
    }

    const styled = toStyled(output, {
      color: (process.env.NO_COLOR ?? '') === '',
      toDocsCommand: (address) => this.#toDocsCommand(address),
    })

    await show(`${styled}\n`, true)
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
      // After `--` an option is a word of the target, so the option comes first there.
      const command = toTarget(target) === target
        ? `${`${this.#bin} docs ${target}`.trimEnd()} --section "<heading>"`
        : `${this.#bin} docs --section "<heading>" ${toTarget(target)}`

      return [...sections.map(({ heading }) => heading), `Read one: ${command}`].join('\n')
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

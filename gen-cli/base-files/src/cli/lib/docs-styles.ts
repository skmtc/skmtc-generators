/**
 * How a docs page looks at a terminal (spec R58). The styles change how a
 * line looks and nothing else: no line is wrapped, padded or joined.
 *
 * This file imports nothing, so its tests load no prompt library.
 */

/** The terminal codes that start and stop each style. */
const CODES = {
  bold: ['\x1b[1m', '\x1b[22m'],
  dim: ['\x1b[2m', '\x1b[22m'],
  underline: ['\x1b[4m', '\x1b[24m'],
  code: ['\x1b[36m', '\x1b[39m'],
} as const

/** Arguments for {@link toStyled}. */
export type ToStyledArgs = {
  /** Whether the output has colors and bold. `NO_COLOR` turns them off. */
  color: boolean
  /**
   * The docs command of the operation page at an address:
   * `cake-shop docs cakes get`. `undefined` for any other address.
   */
  toDocsCommand: (address: string) => string | undefined
}

/**
 * The fence that is open after `line`: `''` for none, else the run of
 * backticks or tildes that opened it. The rules follow CommonMark. A fence
 * opens with three or more of one character, and the line of a backtick
 * fence has no other backtick. It closes with a run of the same character
 * that is at least as long, with no text after it. The indent of a fence is
 * not read, so a fence in a list item opens and closes one too.
 */
export const toOpenFence = (fence: string, line: string): string => {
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

/** An address in a link: it can have one pair of brackets, as `/reports({id})` has. */
const ADDRESS = String.raw`(?:[^()\s]|\([^()\s]*\))+`

/** An image. It is not a link: it stays as it is. */
const IMAGE = String.raw`!\[[^\]]*\]\(${ADDRESS}\)`

/**
 * In this order: a code span in two backticks, which can hold one; a code
 * span; an image; a link, whose text can have code spans and an image. A
 * code span comes first, so a link inside one is code.
 */
const INLINE = new RegExp(
  String.raw`\`\`(.+?)\`\`|\`([^\`]+)\`|(${IMAGE})|\[((?:${IMAGE}|\`[^\`]*\`|[^\]\`])*)\]\((${ADDRESS})\)`,
  'g',
)

/** The lines read so far, and the fence that is open before the next line: `''` for none. */
type Scan = {
  lines: string[]
  fence: string
}

/** The lines of a page with no front matter: the lines from `---` to the next `---`, and the empty lines after them. */
const toBody = (lines: string[]): string[] => {
  const end = lines[0] === '---' ? lines.indexOf('---', 1) : -1
  const rest = lines.slice(end + 1)
  const first = rest.findIndex((line) => line !== '')

  return end === -1 ? lines : rest.slice(first === -1 ? rest.length : first)
}

/**
 * A page as a terminal shows it:
 *
 * - The front matter is left out.
 * - A `#` or `##` heading is bold, with no `#`.
 * - A fenced code block is as it is, with no fence lines.
 * - `` `code` `` has no backticks, and a color.
 * - A link to an operation page of this API is its text, then its docs
 *   command. Any other link is its text, underlined, then the address, dim.
 * - A table row and any other line are as they are.
 */
export const toStyled = (markdown: string, { color, toDocsCommand }: ToStyledArgs): string => {
  const style = (kind: keyof typeof CODES, text: string): string =>
    color ? `${CODES[kind][0]}${text}${CODES[kind][1]}` : text

  const toInline = (line: string): string =>
    line.replace(INLINE, (...groups: (string | undefined)[]) => {
      const [, wide, code, image, text = '', address = ''] = groups

      if (wide !== undefined || code !== undefined) {
        return style('code', (wide ?? code ?? '').trim())
      }

      if (image !== undefined) {
        return image
      }

      const command = toDocsCommand(address)

      return command === undefined
        ? `${style('underline', toInline(text))} ${style('dim', `(${address})`)}`
        : `${toInline(text)} (${command})`
    })

  const toLine = (line: string): string => {
    const heading = /^##? (.+)$/.exec(line)

    if (heading !== null) {
      // The code that ends dim also ends bold, so bold starts again after it.
      return style('bold', toInline(heading[1]).replaceAll(CODES.dim[1], `${CODES.dim[1]}${CODES.bold[0]}`))
    }

    return line.startsWith('|') ? line : toInline(line)
  }

  return toBody(markdown.split('\n')).reduce<Scan>(({ lines, fence }, line) => {
    const open = toOpenFence(fence, line)

    // A line that opens or closes a fence is left out.
    if (open !== fence) {
      return { lines, fence: open }
    }

    return { lines: [...lines, fence === '' ? toLine(line) : line], fence }
  }, { lines: [], fence: '' }).lines.join('\n')
}

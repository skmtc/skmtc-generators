/**
 * The styles of a docs page at a terminal (spec R58): text in, text out.
 */
import { assertEquals } from '@std/assert'
import { toStyled } from '../base-files/src/cli/lib/docs-styles.ts'

const api = 'https://skmtc.dev/acme/apis/cake-shop'

/** The docs command of the one operation page that this program has a command for. */
const toDocsCommand = (address: string): string | undefined =>
  address === `${api}/docs/cakes/:cakeId/get.md` ? 'cake-shop docs cakes get' : undefined

const styled = (markdown: string): string => toStyled(markdown, { color: true, toDocsCommand })
const plain = (markdown: string): string => toStyled(markdown, { color: false, toDocsCommand })

const bold = (text: string): string => `\x1b[1m${text}\x1b[22m`
const dim = (text: string): string => `\x1b[2m${text}\x1b[22m`
const underline = (text: string): string => `\x1b[4m${text}\x1b[24m`
const code = (text: string): string => `\x1b[36m${text}\x1b[39m`

const page = `---
title: "Add a cake."
method: POST
---

# Add a cake.

\`POST /cakes\`

## Response \`201\`

- \`id\` string, see [Get a cake.](${api}/docs/cakes/:cakeId/get.md)
- [\`Cake\`](${api}/schema?at=Cake) and [Delete a cake.](${api}/docs/cakes/:cakeId/delete.md)

| Name | Type |
| --- | --- |
| \`id\` | [text](https://example.com) |

\`\`\`sh
# not a heading, and \`not code\`
curl [not](a-link)
\`\`\`

---

### A small heading`

Deno.test('the front matter is left out, with the empty lines after it', () => {
  assertEquals(styled(page).startsWith(bold('Add a cake.')), true)
  assertEquals(styled(page).includes('title:'), false)
  // The trap: a `---` below the front matter is a line of the page.
  assertEquals(styled(page).split('\n').includes('---'), true)
  assertEquals(styled('---\nnot front matter'), '---\nnot front matter')
})

Deno.test('a # or ## heading is bold with no #, and a smaller heading is as it is', () => {
  const lines = styled(page).split('\n')

  assertEquals(lines[0], bold('Add a cake.'))
  assertEquals(lines.includes(bold(`Response ${code('201')}`)), true)
  assertEquals(lines.at(-1), '### A small heading')
})

Deno.test('a fenced code block is as it is, with no fence lines', () => {
  const lines = styled(page).split('\n')

  assertEquals(lines.some((line) => line.startsWith('```')), false)
  assertEquals(lines.includes('# not a heading, and `not code`'), true)
  assertEquals(lines.includes('curl [not](a-link)'), true)
})

Deno.test('code has no backticks and a color', () => {
  assertEquals(styled(page).split('\n')[2], code('POST /cakes'))
})

Deno.test('a link to an operation of this API becomes its docs command, and any other link keeps its address', () => {
  const lines = styled(page).split('\n')

  assertEquals(lines.includes(`- ${code('id')} string, see Get a cake. (cake-shop docs cakes get)`), true)
  // A schema, and an operation that no command of the program has.
  assertEquals(
    lines.includes(
      `- ${underline(code('Cake'))} ${dim(`(${api}/schema?at=Cake)`)} and ${underline('Delete a cake.')} ${
        dim(`(${api}/docs/cakes/:cakeId/delete.md)`)
      }`,
    ),
    true,
  )
})

Deno.test('a table row is as it is', () => {
  assertEquals(styled(page).split('\n').includes('| `id` | [text](https://example.com) |'), true)
})

Deno.test('with no color the output has no terminal code, and the rest of the rules still apply', () => {
  const lines = plain(page).split('\n')

  assertEquals(plain(page).includes('\x1b'), false)
  assertEquals(lines.slice(0, 3), ['Add a cake.', '', 'POST /cakes'])
  assertEquals(lines.includes('Response 201'), true)
  assertEquals(lines.includes('- id string, see Get a cake. (cake-shop docs cakes get)'), true)
  assertEquals(lines.some((line) => line.startsWith('```')), false)
})

Deno.test('no line is wrapped, padded or joined: each output line is one input line, and not longer', () => {
  const input = page.split('\n')
  // The lines that are left out: the front matter with the empty line after it, and the two fence lines.
  const kept = input.slice(5).filter((line) => !line.startsWith('```'))
  const output = plain(page).split('\n')

  assertEquals(output.length, kept.length)
  // A link that became a docs command is the one line that can be longer.
  assertEquals(
    output.filter((line, index) => line.length > kept[index].length && !line.includes('(cake-shop docs ')),
    [],
  )
})

Deno.test('an address with brackets is whole, an image stays as it is, and code in two backticks keeps its backtick', () => {
  const report = `${api}/docs/reports(:id)/get.md`
  const toCommand = (address: string): string | undefined =>
    address === report ? 'cake-shop docs reports get' : undefined

  assertEquals(
    toStyled(`[Get a report.](${report}) now`, { color: false, toDocsCommand: toCommand }),
    'Get a report. (cake-shop docs reports get) now',
  )
  assertEquals(plain('![a cake](https://example.com/cake.png)'), '![a cake](https://example.com/cake.png)')
  assertEquals(
    plain('[![a cake](https://example.com/cake.png)](https://example.com)'),
    '![a cake](https://example.com/cake.png) (https://example.com)',
  )
  assertEquals(styled('Type `` a`b `` here'), `Type ${code('a`b')} here`)
})

Deno.test('the text of a heading after a link is bold', () => {
  // The trap: the code that ends dim also ends bold.
  assertEquals(
    styled('## See [the site](https://example.com) first'),
    `\x1b[1mSee ${underline('the site')} \x1b[2m(https://example.com)\x1b[22m\x1b[1m first\x1b[22m`,
  )
})

Deno.test('a fence closes only at a run of its own character that is as long, and a page of front matter alone is empty', () => {
  // The trap: inside the tilde fence, the backtick run and the short tilde run are lines of the code.
  const fenced = ['~~~~md', '```', '~~~', '## not a heading', '~~~~', '## A heading'].join('\n')

  assertEquals(plain(fenced), ['```', '~~~', '## not a heading', 'A heading'].join('\n'))
  // A backtick run with a backtick after it on its line opens no fence.
  assertEquals(plain('```json```\n## A heading'), '`json`\nA heading')
  assertEquals(plain('---\ntitle: "x"\n---\n\n'), '')
})

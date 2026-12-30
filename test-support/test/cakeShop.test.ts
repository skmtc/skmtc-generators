/**
 * The Cake Shop output of each generator is formatted (`toFormatted` in
 * `golden.ts`). The golden test shows that a file is the format of the text
 * that the generator writes. This test shows that a second format changes
 * nothing, so each file is what its formatter gives.
 */
import { assert, assertEquals, assertRejects } from '@std/assert'
import { walk } from '@std/fs'
import { extname, fromFileUrl, join, relative } from '@std/path'
import { toFormatted, toGoldenDifferences } from '../golden.ts'

const root = fromFileUrl(new URL('../../', import.meta.url))

const EXTENSIONS = ['.ts', '.tsx', '.go', '.py']

/** The files of the `cake-shop/` folders that a formatter reads, keyed by path from the root. */
const readOutput = async (): Promise<Record<string, string>> => {
  const output: Record<string, string> = {}

  for await (const member of Deno.readDir(root)) {
    if (!member.isDirectory || !member.name.startsWith('gen-')) {
      continue
    }

    const directory = join(root, member.name, 'cake-shop')
    const exists = await Deno.stat(directory).then(() => true, () => false)

    if (!exists) {
      continue
    }

    for await (const { path } of walk(directory, { includeDirs: false, exts: EXTENSIONS })) {
      output[relative(root, path).replaceAll('\\', '/')] = await Deno.readTextFile(path)
    }
  }

  return output
}

Deno.test('Cake Shop output - each file is what its formatter gives', async () => {
  const output = await readOutput()

  for (const extension of EXTENSIONS) {
    assert(
      Object.keys(output).some(path => extname(path) === extension),
      `no ${extension} file under a cake-shop/ folder`
    )
  }

  const formatted = await toFormatted(output)
  const changed = Object.keys(output).filter(path => formatted[path] !== output[path])

  assertEquals(changed, [])
})

Deno.test('toFormatted - a file of another language stays as it is', async () => {
  const artifacts = { 'README.md': '# A   title\n\n\n', 'src/model.rs': 'struct  A{}' }

  assertEquals(await toFormatted(artifacts), artifacts)
})

Deno.test('toFormatted - a file that a formatter refuses fails with its path and the message', async () => {
  const error = await assertRejects(() => toFormatted({ 'src/broken.ts': 'export const = {' }))

  assert(error instanceof Error)
  assert(error.message.startsWith('src/broken.ts: '), error.message)
})

Deno.test('toGoldenDifferences - a file that a formatter refuses stops the test before anything is written', async () => {
  // A folder that does not exist. The test task has no `--allow-write`, so a
  // write would fail with another message.
  const directory = join(root, 'test-support', 'never-written')
  const previous = Deno.env.get('GOLDEN')
  Deno.env.set('GOLDEN', 'write')

  try {
    await assertRejects(
      () => toGoldenDifferences({ artifacts: { 'src/broken.ts': 'export const = {' }, directory }),
      Error,
      'src/broken.ts: '
    )
  } finally {
    previous === undefined ? Deno.env.delete('GOLDEN') : Deno.env.set('GOLDEN', previous)
  }

  assertEquals(await Deno.stat(directory).then(() => true, () => false), false)
})

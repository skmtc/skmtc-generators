import { assertEquals } from '@std/assert'
import { isPublished } from './release.ts'

type Answer = { status: number; body: unknown }

/** Runs `run` with `fetch` answering each registry lookup from `answers`, in order. */
const withRegistry = async <Result>(answers: Answer[], run: () => Promise<Result>): Promise<Result> => {
  const original = globalThis.fetch
  const queue = [...answers]

  globalThis.fetch = () => {
    const answer = queue.shift() ?? { status: 500, body: {} }

    return Promise.resolve(new Response(JSON.stringify(answer.body), { status: answer.status }))
  }

  try {
    return await run()
  } finally {
    globalThis.fetch = original
  }
}

const check = { jsrUrl: 'https://registry.test/', name: '@skmtc/gen-x', version: '1.2.3', pause: 0 }

// The trap: jsr.io answered `deno publish` with a 500 for a version that it
// published, the release stopped, and the packages after it were left out.
Deno.test('isPublished - a version the registry lists was published', async () => {
  const published = await withRegistry(
    [{ status: 200, body: { versions: { '1.2.3': {} } } }],
    () => isPublished(check)
  )

  assertEquals(published, true)
})

Deno.test('isPublished - a version the registry lists a moment later was published', async () => {
  const published = await withRegistry(
    [
      { status: 500, body: {} },
      { status: 200, body: { versions: { '1.2.2': {} } } },
      { status: 200, body: { versions: { '1.2.2': {}, '1.2.3': {} } } }
    ],
    () => isPublished(check)
  )

  assertEquals(published, true)
})

Deno.test('isPublished - a version the registry never lists was not published', async () => {
  const published = await withRegistry(
    [
      { status: 200, body: { versions: { '1.2.2': {} } } },
      { status: 200, body: { versions: { '1.2.2': {} } } }
    ],
    () => isPublished({ ...check, attempts: 2 })
  )

  assertEquals(published, false)
})

Deno.test('isPublished - a package the registry does not know was not published', async () => {
  const published = await withRegistry([{ status: 404, body: {} }], () =>
    isPublished({ ...check, attempts: 1 })
  )

  assertEquals(published, false)
})

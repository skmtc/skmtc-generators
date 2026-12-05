import { assertEquals } from '@std/assert'
import { isPublished, packageApiUrl, registryState } from './release.ts'

type Answer = { status: number; body: unknown }

/**
 * Runs `run` with `fetch` answering each registry lookup from `answers`, in
 * order. `run` gets the list that the URL of each lookup is added to.
 */
const withRegistry = async <Result>(
  answers: Answer[],
  run: (urls: string[]) => Promise<Result>
): Promise<Result> => {
  const original = globalThis.fetch
  const queue = [...answers]
  const urls: string[] = []

  globalThis.fetch = input => {
    urls.push(new Request(input).url)
    const answer = queue.shift() ?? { status: 500, body: {} }

    return Promise.resolve(new Response(JSON.stringify(answer.body), { status: answer.status }))
  }

  try {
    return await run(urls)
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
    async urls => {
      const result = await isPublished(check)

      // jsr.io caches an answer by its full URL, so each lookup needs a new one.
      assertEquals(new Set(urls).size, 3)

      return result
    }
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

Deno.test('packageApiUrl - names the jsr.io API for a scoped package', () => {
  assertEquals(
    packageApiUrl('https://jsr.io/', '@skmtc/gen-ruby-data'),
    'https://api.jsr.io/scopes/skmtc/packages/gen-ruby-data'
  )
})

Deno.test('packageApiUrl - has none for another registry', () => {
  assertEquals(packageApiUrl('https://jsr.skmtc.co.uk/', '@skmtc/gen-ruby-data'), null)
})

// A package created on jsr.io and linked to this repository, with no version
// yet: meta.json is a 404 until its first version, the API answers 200.
Deno.test('registryState - a package created on jsr.io with no version is known', async () => {
  const state = await withRegistry(
    [
      { status: 404, body: {} },
      { status: 200, body: { scope: 'skmtc', name: 'gen-x', versionCount: 0 } }
    ],
    async urls => {
      const result = await registryState('https://jsr.io/', '@skmtc/gen-x', '0.1.0')
      assertEquals(urls, [
        'https://jsr.io/@skmtc/gen-x/meta.json',
        'https://api.jsr.io/scopes/skmtc/packages/gen-x'
      ])
      return result
    }
  )

  assertEquals(state, { state: 'known', hasVersion: false })
})

Deno.test('registryState - a package jsr.io does not have is unknown', async () => {
  const state = await withRegistry(
    [
      { status: 404, body: {} },
      { status: 404, body: { code: 'packageNotFound' } }
    ],
    () => registryState('https://jsr.io/', '@skmtc/gen-x', '0.1.0')
  )

  assertEquals(state, { state: 'unknown-package' })
})

Deno.test('registryState - another registry is not asked for its API', async () => {
  const state = await withRegistry([{ status: 404, body: {} }], async urls => {
    const result = await registryState('https://registry.test/', '@skmtc/gen-x', '0.1.0')
    assertEquals(urls, ['https://registry.test/@skmtc/gen-x/meta.json'])
    return result
  })

  assertEquals(state, { state: 'unknown-package' })
})

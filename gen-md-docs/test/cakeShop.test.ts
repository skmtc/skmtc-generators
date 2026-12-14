/**
 * The output of this generator for Cake Shop Main is in `cake-shop/`. This test runs the generator again and fails on
 * a difference, so the output in the repository is what the generator writes
 * now. `deno task golden` writes the output again.
 */
import { assertEquals } from '@std/assert'
import { fromFileUrl } from '@std/path'
import { cakeShopMainDocument, runE2eFixture, toGoldenDifferences } from '@skmtc/test-support'
import { mdTypesEntry } from '@skmtc/gen-md-types'
import { mdDocsEntry } from '../src/mod.ts'

const directory = fromFileUrl(new URL('../cake-shop/', import.meta.url))

Deno.test('Cake Shop Main - the output is the output in the repository', async () => {
  const { artifacts } = runE2eFixture({
    peers: [mdTypesEntry],
    id: '@skmtc/gen-md-docs',
    entry: mdDocsEntry,
    document: cakeShopMainDocument
  })

  assertEquals(await toGoldenDifferences({ artifacts, directory }), [])
})

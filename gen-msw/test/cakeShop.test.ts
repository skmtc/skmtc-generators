/**
 * The output of this generator for Cake Shop Main is in `cake-shop/`, and the
 * README shows a part of it. This test runs the generator again and fails on
 * a difference, so the output in the repository is what the generator writes
 * now. `deno task golden` writes the output again.
 */
import { assertEquals } from '@std/assert'
import { fromFileUrl } from '@std/path'
import { cakeShopMainDocument, runE2eFixture, toGoldenDifferences, toReadmeDifferences } from '@skmtc/test-support'
import { peers } from './helpers/peers.ts'
import { MswEntry } from '../src/mod.ts'

const directory = fromFileUrl(new URL('../cake-shop/', import.meta.url))

Deno.test('Cake Shop Main - the output is the output in the repository', async () => {
  const { artifacts } = runE2eFixture({
    peers,
    id: '@skmtc/gen-msw',
    entry: MswEntry,
    document: cakeShopMainDocument
  })

  assertEquals(await toGoldenDifferences({ artifacts, directory }), [])
})

// After the test above: with `GOLDEN=write` that test writes the files that
// this block shows.
Deno.test('Cake Shop Main - the README shows the output in the repository', async () => {
  const differences = await toReadmeDifferences({
    readme: fromFileUrl(new URL('../README.md', import.meta.url)),
    directory,
    files: [
      {
        file: 'src/mocks/handlers.generated.ts',
        from: "export const getCakesHandler = http.get<never, never, CakePage>('/cakes', () => {",
        to: '});'
      },
      {
        file: 'src/mocks/handlers.generated.ts',
        from: "export const postOrdersHandler = http.post<never, NewOrder, Order>('/orders', () => {",
        to: '});'
      }
    ],
    language: 'ts'
  })

  assertEquals(differences, [])
})

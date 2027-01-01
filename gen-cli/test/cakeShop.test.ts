/**
 * The output of this generator for Cake Shop Main is in `cake-shop/`, and the
 * README shows a part of it. This test runs the generator again and fails on
 * a difference, so the output in the repository is what the generator writes
 * now. `deno task golden` writes the output again.
 */
import { assertEquals } from '@std/assert'
import { fromFileUrl } from '@std/path'
import { cakeShopMainDocument, toGoldenDifferences, toReadmeDifferences } from '@skmtc/test-support'
import { run } from './run.ts'

const directory = fromFileUrl(new URL('../cake-shop/', import.meta.url))

Deno.test('Cake Shop Main - the output is the output in the repository', async () => {
  // With the `docs` setting, so that the folder shows the `docs` command. Cake Shop is `skmtc/cake-shop` on skmtc.dev.
  const { artifacts } = run({
    document: cakeShopMainDocument,
    enrichments: { _generator: { docs: { api: 'skmtc/cake-shop' } } },
  })

  assertEquals(await toGoldenDifferences({ artifacts, directory }), [])
})

// After the test above: with `GOLDEN=write` that test writes the files that
// this block shows.
Deno.test('Cake Shop Main - the README shows the output in the repository', async () => {
  const differences = await toReadmeDifferences({
    readme: fromFileUrl(new URL('../README.md', import.meta.url)),
    directory,
    files: ['src/cli/cakes/list.generated.ts', 'src/cli/orders/create.generated.ts'],
    language: 'ts',
  })

  assertEquals(differences, [])
})

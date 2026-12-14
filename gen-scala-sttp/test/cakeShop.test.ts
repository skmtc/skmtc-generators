/**
 * The output of this generator for Cake Shop Main is in `cake-shop/`, and the
 * README shows a part of it. This test runs the generator again and fails on
 * a difference, so the output in the repository is what the generator writes
 * now. `deno task golden` writes the output again.
 */
import { assertEquals } from '@std/assert'
import { fromFileUrl } from '@std/path'
import { cakeShopMainDocument, toGoldenDifferences, toReadmeDifferences } from '@skmtc/test-support'
import { generate } from './generate.ts'

const directory = fromFileUrl(new URL('../cake-shop/', import.meta.url))

Deno.test('Cake Shop Main - the output is the output in the repository', async () => {
  const { artifacts } = generate(cakeShopMainDocument)

  assertEquals(await toGoldenDifferences({ artifacts, directory }), [])
})

// After the test above: with `GOLDEN=write` that test writes the files that
// this block shows.
Deno.test('Cake Shop Main - the README shows the output in the repository', async () => {
  const differences = await toReadmeDifferences({
    readme: fromFileUrl(new URL('../README.md', import.meta.url)),
    directory,
    files: [
      { file: 'api/CakesService.generated.scala', from: '  def getApiCakes(', to: '      .as[CakePage]' },
      { file: 'api/OrdersService.generated.scala', from: '  def createApiOrders(', to: '      .as[Order]' },
    ],
    language: 'scala',
  })

  assertEquals(differences, [])
})

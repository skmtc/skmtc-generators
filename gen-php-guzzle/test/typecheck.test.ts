/**
 * The ground-truth gate: load each generated file and the two hand-written
 * files with `php`, which compiles them, with Guzzle from Composer, and
 * call the pet store SDK and the edge SDK against a fake server. A pinned
 * string is just as happy to pin PHP that the compiler refuses.
 *
 * Opt-in (`deno task test:typecheck`) because it needs write and run, which
 * the default test task does not grant, and `php` and `composer` on the
 * PATH.
 */
import { assertEquals } from '@std/assert'
import { cakeShopMainDocument, checkPhp } from '@skmtc/test-support'
import { edge } from '@skmtc/test-support/documents/edge.php-guzzle'
import { generate } from './generate.ts'
import { petstore } from '@skmtc/test-support/documents/petstore'

const baseFiles = [new URL('../base-files/', import.meta.url)]

const packages = ['guzzlehttp/guzzle:^7.0']

Deno.test({
  name:
    'typecheck - the pet store SDK compiles, and answers as the document says',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(petstore)

    // Also fails when a file that `sdk.php` does not need is missing.
    assertEquals(Object.keys(artifacts).length, 7)

    assertEquals(
      await checkPhp({
        artifacts,
        baseFiles,
        packages,
        test: new URL('./sdk.php', import.meta.url),
        support: [new URL('./support.php', import.meta.url)],
      }),
      [],
    )
  },
})

Deno.test({
  name:
    'typecheck - the edge SDK compiles, and sends each value in its wire form',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(edge)

    assertEquals(Object.keys(artifacts).toSorted(), [
      'src/Api/Client.php',
      'src/Api/DefaultService.php',
      'src/Api/FilesService.php',
      'src/Api/PetStoreService.php',
      'src/Api/ThingsService.php',
      'src/Model/CreateApiFilesBody.php',
      'src/Model/GetApiFilesFilterParam.php',
      'src/Model/GetApiFilesOrderParam.php',
      'src/Model/Kind.php',
      'src/Model/Thing.php',
    ])

    assertEquals(
      await checkPhp({
        artifacts,
        baseFiles,
        packages,
        test: new URL('./wire.php', import.meta.url),
        support: [new URL('./support.php', import.meta.url)],
      }),
      [],
    )
  },
})

Deno.test({
  name: 'typecheck - the default settings give files that compile',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(petstore, {})

    assertEquals(Object.keys(artifacts).length, 7)

    assertEquals(await checkPhp({ artifacts, baseFiles, packages }), [])
  },
})

// The output in `cake-shop/` is this run's output (`cakeShop.test.ts`), so the
// code that the README shows passes the same check.
Deno.test({
  name: 'typecheck - the output for Cake Shop Main compiles',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(cakeShopMainDocument)

    // A failed run renders no files, and nothing then fails the check.
    assertEquals(Object.keys(artifacts).length, 30)

    assertEquals(await checkPhp({ artifacts, baseFiles, packages }), [])
  },
})

Deno.test({
  name: 'typecheck - two operations that give one method name compile',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const toPath = (...names: string[]) => ({
      get: {
        tags: ['things'],
        parameters: names.map((name) => ({
          name,
          in: 'path',
          required: true,
          schema: { type: 'string' },
        })),
        responses: { '204': { description: 'done' } },
      },
    })

    const { artifacts } = generate({
      openapi: '3.0.3',
      info: { title: 'One name', version: '1.0.0' },
      paths: {
        '/orders': toPath(),
        '/orders/': toPath(),
        '/application.changeStage': toPath(),
        '/application.change_stage': toPath(),
      },
    })

    assertEquals(Object.keys(artifacts).toSorted(), [
      'src/Api/Client.php',
      'src/Api/ThingsService.php',
    ])

    assertEquals(await checkPhp({ artifacts, baseFiles, packages }), [])
  },
})

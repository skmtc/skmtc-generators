/**
 * The ground-truth gate: compile each generated module with
 * `swiftc -typecheck`. A pinned string is just as happy to pin Swift that
 * the compiler refuses.
 *
 * Opt-in (`deno task test:typecheck`) because it needs write and run,
 * which the default test task does not grant, and `swiftc` on the PATH.
 */
import { assertEquals } from '@std/assert'
import { cakeShopMainDocument, checkSwift } from '@skmtc/test-support'
import { edgeFixture, namesFixture } from '@skmtc/test-support/documents/fixtures.swift-codable'
import { generate } from './generate.ts'

/** The hand-written files that the output reads: `JSONValue` and `Indirect`. */
const baseFiles = [new URL('../base-files/', import.meta.url)]

Deno.test({
  name: 'typecheck - the models of the fixture compile',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate()

    // A failed run renders no files, and nothing then fails the check.
    assertEquals(Object.keys(artifacts).length, 15)

    assertEquals(await checkSwift({ artifacts, baseFiles }), [])
  },
})

Deno.test({
  name: 'typecheck - the models of the edge fixture compile',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(edgeFixture)

    assertEquals(Object.keys(artifacts).length, 11)

    assertEquals(await checkSwift({ artifacts, baseFiles }), [])
  },
})

Deno.test({
  name: 'typecheck - each kind of declaration compiles',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(namesFixture)

    assertEquals(Object.keys(artifacts).length, 19)

    assertEquals(await checkSwift({ artifacts, baseFiles }), [])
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

    assertEquals(await checkSwift({ artifacts, baseFiles }), [])
  },
})

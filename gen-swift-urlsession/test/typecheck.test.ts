/**
 * The ground-truth gate: compile each generated SDK with the hand-written
 * client and the hand-written files of the models, with
 * `swiftc -typecheck`. A pinned string is just as happy to pin Swift
 * that the compiler refuses.
 *
 * Opt-in (`deno task test:typecheck`) because it needs write and run,
 * which the default test task does not grant, and `swiftc` on the PATH.
 */
import { assertEquals } from '@std/assert'
import { cakeShopMainDocument, checkSwift } from '@skmtc/test-support'
import { edge } from '@skmtc/test-support/documents/edge.swift-urlsession'
import { generate } from './generate.ts'
import { petstore } from '@skmtc/test-support/documents/petstore'

/** The hand-written files that the output reads: the client, `JSONValue` and `Indirect`. */
const baseFiles = [
  new URL('../base-files/', import.meta.url),
  new URL('../../gen-swift-codable/base-files/', import.meta.url),
]

Deno.test({
  name: 'typecheck - the pet store SDK compiles',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(petstore)

    // A failed run renders no files, and nothing then fails the check.
    assertEquals(Object.keys(artifacts).length, 7)

    assertEquals(await checkSwift({ artifacts, baseFiles }), [])
  },
})

Deno.test({
  name: 'typecheck - the edge SDK compiles',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = generate(edge)

    assertEquals(Object.keys(artifacts).toSorted(), [
      'Sources/PetStore/CreateApiFilesBody.generated.swift',
      'Sources/PetStore/DefaultService.generated.swift',
      'Sources/PetStore/FilesService.generated.swift',
      'Sources/PetStore/GetApiUsersIdNotesShapeParam.generated.swift',
      'Sources/PetStore/PatchApiUsersIdNotesBody.generated.swift',
      'Sources/PetStore/PatchApiUsersIdNotesFilterParam.generated.swift',
      'Sources/PetStore/PatchApiUsersIdNotesResponse.generated.swift',
      'Sources/PetStore/RequestService.generated.swift',
      'Sources/PetStore/SessionService.generated.swift',
    ])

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
    assertEquals(Object.keys(artifacts).length, 33)

    assertEquals(await checkSwift({ artifacts, baseFiles }), [])
  },
})

Deno.test({
  name: 'typecheck - a model named as a service compiles',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const document = structuredClone(petstore)

    Object.assign(document.components.schemas, {
      PetsService: { type: 'object', properties: { id: { type: 'string' } } },
    })

    const { artifacts } = generate(document)

    // A failed run renders no files, and nothing then fails the check.
    assertEquals(Object.keys(artifacts).length, 8)

    assertEquals(await checkSwift({ artifacts, baseFiles }), [])
  },
})

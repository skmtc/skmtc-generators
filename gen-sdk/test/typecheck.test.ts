/**
 * Generate the SDK and compile it together with the base files of this
 * package, the real ones and not stubs. Each file is then loaded first, in a
 * process of its own. A text that a test pins can be code that does not
 * compile.
 *
 * Opt-in (`deno task test:typecheck`) because it needs write, run and net,
 * which the default test task does not grant.
 */
import { assertEquals } from '@std/assert'
import { cakeShopMainDocument, checkGenerated } from '@skmtc/test-support'
import { readBaseFiles, sdkBaseFiles } from './baseFiles.ts'
import { run } from './run.ts'

/** What the generated files import besides `@/`. The base files import only Node built-ins. */
const IMPORTS = { zod: 'npm:zod@4.6.7' }

Deno.test({
  name: 'typecheck - the Cake Shop SDK compiles with its base files, and each file loads',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    const { artifacts } = run({ document: cakeShopMainDocument })
    const baseFiles = await readBaseFiles(sdkBaseFiles)

    // A failed run renders no files, and nothing then fails the check.
    assertEquals(Object.keys(artifacts).some((path) => path.startsWith('src/sdk/')), true)
    assertEquals(Object.keys(baseFiles).toSorted(), ['src/sdk/lib/errors.ts', 'src/sdk/lib/request.ts'])
    assertEquals(await checkGenerated({ artifacts: { ...artifacts, ...baseFiles }, imports: IMPORTS }), [])
  },
})

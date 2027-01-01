/**
 * Generate the CLI and compile it together with the base files of this
 * package and of `@skmtc/gen-sdk`, the real ones and not stubs, against the
 * npm packages of the import map of the base files. A text that a test pins
 * can be code that does not compile.
 *
 * Compile only (`load: false`). A command imports `@clack/prompts`, which
 * reads `TERM` when it loads, and the loader grants no env. `src/bin.ts` also
 * runs the program when it loads. The end-to-end tests (`deno task test:e2e`)
 * run a generated program.
 *
 * Opt-in (`deno task test:typecheck`) because it needs write, run and net,
 * which the default test task does not grant.
 */
import { assert, assertEquals } from '@std/assert'
import { fromFileUrl, join } from '@std/path'
import { cakeShopMainDocument, checkGenerated } from '@skmtc/test-support'
import { readBaseFiles, sdkBaseFiles } from '../../gen-sdk/test/baseFiles.ts'
import { run } from './run.ts'

/** The base files of this package. */
const cliBaseFiles = fromFileUrl(new URL('../base-files/', import.meta.url))

const isStringRecord = (value: unknown): value is Record<string, string> =>
  typeof value === 'object' && value !== null && Object.values(value).every((item) => typeof item === 'string')

/** The import map of the base files, as a project has it. `checkGenerated` adds `@/` itself. */
const readImports = async (): Promise<Record<string, string>> => {
  const config: unknown = JSON.parse(await Deno.readTextFile(join(cliBaseFiles, 'deno.json')))

  assert(typeof config === 'object' && config !== null && 'imports' in config, 'base-files/deno.json has no imports')
  assert(isStringRecord(config.imports), 'the imports of base-files/deno.json are not all strings')

  return Object.fromEntries(Object.entries(config.imports).filter(([name]) => name !== '@/'))
}

Deno.test({
  name: 'typecheck - the Cake Shop CLI compiles with its base files and those of the SDK',
  ignore: Deno.env.get('TYPECHECK') !== '1',
  fn: async () => {
    // With the `docs` setting, as the Cake Shop folder has it, so that the `docs` command compiles too.
    const { artifacts } = run({
      document: cakeShopMainDocument,
      enrichments: { _generator: { docs: { api: 'skmtc/cake-shop' } } },
    })
    const baseFiles = { ...(await readBaseFiles(sdkBaseFiles)), ...(await readBaseFiles(cliBaseFiles)) }

    // A failed run renders no files, and nothing then fails the check.
    assertEquals(Object.keys(artifacts).some((path) => path.startsWith('src/cli/')), true)
    // The entry of the program imports the generated program, so the compile starts there too.
    assertEquals('src/bin.ts' in baseFiles, true)
    assertEquals(Object.keys(baseFiles).filter((path) => path.startsWith('src/sdk/lib/')).length, 2)

    const failures = await checkGenerated({
      artifacts: { ...artifacts, ...baseFiles },
      imports: await readImports(),
      load: false,
    })

    assertEquals(failures, [])
  },
})

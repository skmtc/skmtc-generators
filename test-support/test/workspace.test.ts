/**
 * Workspace invariants that per-generator tests cannot see, because every
 * test run resolves the workspace's single copy of core.
 *
 * #48: the published generators pinned an older `@skmtc/core` than the CLI
 * installs, so a user's bundle held two copies of core, the engine's
 * `instanceof` checks failed across them, and every file came out empty
 * with exit 0. The pins had drifted apart one package at a time. These tests
 * fail the moment one pin moves without the others.
 */
import { assert, assertEquals } from '@std/assert'
import { parse } from '@std/yaml'

type DenoJson = {
  name?: string
  version?: string
  imports?: Record<string, string>
  workspace?: string[]
  lint?: { plugins?: string[]; rules?: { exclude?: string[] } }
}

const rootUrl = new URL('../../', import.meta.url)

const readJson = <T>(path: string): T => JSON.parse(Deno.readTextFileSync(new URL(path, rootUrl)))

const root = readJson<DenoJson>('deno.json')

const members = (root.workspace ?? []).map(dir => {
  const path = dir.replace(/^\.\//, '')
  return { dir: path, config: readJson<DenoJson>(`${path}/deno.json`) }
})

/** The version in a `jsr:@scope/name@version[/sub]` specifier. */
const toPinnedVersion = (specifier: string): string | undefined =>
  specifier.match(/^jsr:@[^/]+\/[^@]+@([^/]+)/)?.[1]

/** Every member's pin of `name`, as `{ dir: version }`. */
const toMemberPins = (name: string): Record<string, string | undefined> =>
  Object.fromEntries(
    members
      .filter(({ config }) => config.imports?.[name])
      .map(({ dir, config }) => [dir, toPinnedVersion(config.imports?.[name] ?? '')])
  )

const rootCorePin = toPinnedVersion(root.imports?.['@skmtc/core'] ?? '')

Deno.test('workspace - every member pins @skmtc/core at the root pin', () => {
  assert(rootCorePin, 'the root import map must pin @skmtc/core')

  assertEquals(
    Object.entries(toMemberPins('@skmtc/core')).filter(([, version]) => version !== rootCorePin),
    [],
    `every @skmtc/core pin must be ${rootCorePin}`
  )
})

for (const name of ['@skmtc/lang-typescript', '@skmtc/lang-kotlin', '@skmtc/lang-python', '@skmtc/lang-go', '@skmtc/lang-blood']) {
  Deno.test(`workspace - every member pins the same ${name}`, () => {
    const pins = toMemberPins(name)
    const versions = new Set(Object.values(pins))

    assertEquals(versions.size, 1, `${name} pins disagree: ${JSON.stringify(pins)}`)
  })
}

Deno.test('workspace - every member declares the root lint plugins', () => {
  // #56: gen-fetch-example had no `lint` block, so its clones got no
  // `skmtc/*` rules. A member that spells the plugin differently from the
  // root makes `deno lint` fail with "Linter plugin skmtc has already been
  // registered", so the specifiers must match exactly.
  const rootPlugins = root.lint?.plugins ?? []
  assert(rootPlugins.length > 0, 'the root deno.json must declare lint plugins')

  assertEquals(
    members
      .filter(({ config }) => JSON.stringify(config.lint?.plugins) !== JSON.stringify(rootPlugins))
      .map(({ dir, config }) => `${dir}: ${JSON.stringify(config.lint?.plugins ?? null)}`),
    [],
    `every member's lint.plugins must be ${JSON.stringify(rootPlugins)}`
  )
})

Deno.test('workspace - no deno.json commits a links line', () => {
  // A `links` entry points at a path on one machine. CI and every other
  // checkout fail on it, so it stays local and out of every commit.
  const configs = [{ dir: '.', config: root }, ...members]

  assertEquals(
    configs.filter(({ config }) => 'links' in config).map(({ dir }) => `${dir}/deno.json`),
    [],
    'remove `links` from these files: a link points at a path on one machine, so CI and every other checkout fail on it'
  )
})

Deno.test('workspace - a pin on another workspace generator names its current version', () => {
  // A pin that misses the member's version resolves from jsr.io instead, and
  // brings that release's own core pin with it.
  const versions = new Map(members.map(({ config }) => [config.name, config.version]))

  const stale = members.flatMap(({ dir, config }) =>
    Object.entries(config.imports ?? {})
      .filter(([name, specifier]) => versions.has(name) && specifier.startsWith('jsr:'))
      .filter(([name, specifier]) => toPinnedVersion(specifier) !== versions.get(name))
      .map(([name, specifier]) => `${dir}: ${specifier} (workspace has ${versions.get(name)})`)
  )

  assertEquals(stale, [])
})

const lockedPackages = Object.keys(readJson<{ jsr?: Record<string, unknown> }>('deno.lock').jsr ?? {})

Deno.test('workspace - the lockfile resolves one @skmtc/core, at the root pin', () => {
  assert(rootCorePin, 'the root import map must pin @skmtc/core')

  assertEquals(lockedPackages.filter(key => key.startsWith('@skmtc/core@')), [`@skmtc/core@${rootCorePin}`])
})

for (const name of ['@skmtc/lang-typescript', '@skmtc/lang-kotlin', '@skmtc/lang-python', '@skmtc/lang-go', '@skmtc/lang-blood']) {
  Deno.test(`workspace - the lockfile resolves one ${name}, at the members' pin`, () => {
    // A second copy of a lang package brings its own core range, so the
    // lock must hold only the version the members pin.
    const versions = [...new Set(Object.values(toMemberPins(name)))]
    assertEquals(versions.length, 1, `${name} pins disagree: ${JSON.stringify(versions)}`)

    assertEquals(lockedPackages.filter(key => key.startsWith(`${name}@`)), [`${name}@${versions[0]}`])
  })
}

/** Every `.ts` and `.tsx` file under a directory, by its path from the root. */
const toSourceFiles = (url: URL): { path: string; text: string }[] =>
  [...Deno.readDirSync(url)].flatMap(entry => {
    const child = new URL(entry.isDirectory ? `${entry.name}/` : entry.name, url)

    if (entry.isDirectory) {
      return toSourceFiles(child)
    }

    return /\.tsx?$/.test(entry.name)
      ? [{ path: child.pathname.slice(rootUrl.pathname.length), text: Deno.readTextFileSync(child) }]
      : []
  })

/** The source of every generator member, from each `gen-*` member's `src/`. */
const generatorSources = members
  .filter(({ dir }) => dir.startsWith('gen-'))
  .flatMap(({ dir }) => toSourceFiles(new URL(`${dir}/src/`, rootUrl)))

Deno.test('workspace - no generator source imports an OS-aware path module', () => {
  // An export path is `@/` plus a forward-slash path on every host. `join`
  // from @std/path or node:path spells it with `\` on Windows.
  const offenders = generatorSources
    .filter(({ text }) => /from ['"](@std\/path[^'"]*|jsr:@std\/path[^'"]*|node:path)['"]/.test(text))
    .map(({ path }) => path)

  assertEquals(offenders, [])
})

Deno.test('workspace - no generator source mentions rootRef', () => {
  // Core 0.58.0 removed `rootRef` (skmtc/skmtc#494). The type check rejects it
  // only where it reaches core; a generator's own argument types still take it.
  const offenders = generatorSources.filter(({ text }) => text.includes('rootRef')).map(({ path }) => path)

  assertEquals(offenders, [])
})

Deno.test('workspace - the root import map and the generator sources name no GraphQL', () => {
  // Core 0.59.0 removed GraphQL input (skmtc/skmtc#520). No type check sees an
  // unused import or a comment that still says the input is read.
  const graphql = /graphql|gql/i
  // An alias can hide the package, so the specifier counts as well as the name.
  const imports = Object.entries(root.imports ?? {})
    .filter(entry => graphql.test(entry.join(' ')))
    .map(([name]) => name)
  const sources = generatorSources.filter(({ text }) => graphql.test(text)).map(({ path }) => path)

  assertEquals([...imports, ...sources], [])
})

type Mapping = Record<string, unknown>

const isMapping = (value: unknown): value is Mapping =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** `value` narrowed to a mapping, or a failure naming where it was expected. */
const toMapping = (value: unknown, where: string): Mapping => {
  assert(isMapping(value), `${where} must be a mapping`)
  return value
}

const workflowsUrl = new URL('.github/workflows/', rootUrl)

/** The parsed workflow `.github/workflows/<file>`. */
const readWorkflow = (file: string): Mapping =>
  toMapping(parse(Deno.readTextFileSync(new URL(file, workflowsUrl))), file)

const workflow = readWorkflow('tests-coverage.yml')

const toJob = (name: string): Mapping => toMapping(toMapping(workflow.jobs, 'jobs')[name], `jobs.${name}`)

/** The job's matrix, which must hold `generator` and nothing else: an
 *  `include` or `exclude` would change what runs without touching the list. */
const toMatrix = (name: string): string[] => {
  const matrix = toMapping(toMapping(toJob(name).strategy, `${name}.strategy`).matrix, `${name}.strategy.matrix`)

  assertEquals(Object.keys(matrix), ['generator'], `${name}.strategy.matrix must hold only generator`)

  const { generator } = matrix
  assert(
    Array.isArray(generator) && generator.every(item => typeof item === 'string'),
    `${name}.strategy.matrix.generator must be a list of names`
  )

  return generator
}

/** Conditions that would let a matrix entry skip or ignore the one step whose
 *  `run` matches `command`, or run it in a directory other than its own. */
const toSkips = (name: string, command: RegExp): string[] => {
  const job = toJob(name)

  const steps = job.steps
  assert(Array.isArray(steps), `${name}.steps must be a list`)

  const matched = steps
    .map((step, index) => toMapping(step, `${name}.steps[${index}]`))
    .filter(({ run }) => typeof run === 'string' && command.test(run.trim()))

  assertEquals(matched.length, 1, `${name} must have one step that runs ${command}`)

  const [step] = matched
  const directory = step['working-directory'] === '${{ matrix.generator }}'
    ? []
    : [`${name}: working-directory: ${step['working-directory']}`]

  return [job, step].flatMap(entry =>
    ['if', 'continue-on-error'].filter(key => key in entry).map(key => `${name}: ${key}: ${entry[key]}`)
  ).concat(directory)
}

const testCommand = /^deno task test(:coverage)?$/

Deno.test('workspace - the Linux and Windows test matrices both list every member', () => {
  // #50: members added to the coverage matrix got no Windows run, so their
  // forward-slash export paths were never checked where `\` is the separator.
  const coverage = toMatrix('coverage')
  const windows = toMatrix('tests-windows')

  assertEquals(windows, coverage)
  assertEquals([...coverage].sort(), members.map(({ dir }) => dir).sort())
})

Deno.test('workspace - every matrix entry runs its tests unconditionally', () => {
  assertEquals([...toSkips('coverage', testCommand), ...toSkips('tests-windows', testCommand)], [])
})

Deno.test('workspace - every matrix entry lints its own member unconditionally', () => {
  // The lint step once ran for gen-fetch-example only, so a `skmtc/*` rule
  // violation in any other generator never failed CI.
  assertEquals(toSkips('coverage', /^deno lint$/), [])
})

Deno.test('workspace - no lint rule is excluded at the root', () => {
  // A clone copies one member's deno.json, not the root's. An exclude at the
  // root passes CI while every clone of that member fails `deno lint`.
  assertEquals(root.lint?.rules, undefined)
})

/** Every path filter in every workflow, as `{ file: { event: { filter: patterns } } }`.
 *  Workflows and events without one are left out. */
const toPathFilters = (): Record<string, Record<string, Mapping>> => {
  const files = [...Deno.readDirSync(workflowsUrl)]
    .filter(entry => entry.isFile && /\.ya?ml$/.test(entry.name))
    .map(entry => entry.name)
    .sort()

  return Object.fromEntries(
    files
      .map(file => {
        const { on } = readWorkflow(file)
        const events = isMapping(on) ? Object.entries(on) : []

        const filtered = events
          .filter((entry): entry is [string, Mapping] => isMapping(entry[1]))
          .map(([event, trigger]) => [
            event,
            Object.fromEntries(['paths', 'paths-ignore'].filter(key => key in trigger).map(key => [key, trigger[key]]))
          ] as const)
          .filter(([, filters]) => Object.keys(filters).length > 0)

        return [file, Object.fromEntries(filtered)] as const
      })
      .filter(([, events]) => Object.keys(events).length > 0)
  )
}

Deno.test('workspace - only a retro-only push to main skips the test and publish runs', () => {
  // #61: every delivery ends with a push that adds only retros/<file>.md.
  // Any wider filter, or one on another trigger or workflow, would let a code
  // change skip its tests.
  const retrosOnly = { 'paths-ignore': ['retros/**'] }

  assertEquals(toPathFilters(), {
    'publish.yml': { push: retrosOnly },
    'tests-coverage.yml': { push: retrosOnly }
  })
})

Deno.test('workspace - every pull request runs the test workflow', () => {
  // A skipped workflow leaves a required check pending, so once #54 makes a
  // test check required, a pull request that starts no run can never merge.
  // toPathFilters above keeps pull_request unfiltered; this keeps it present.
  assert(isMapping(workflow.on) && 'pull_request' in workflow.on, 'tests-coverage.yml must run on pull_request')
})

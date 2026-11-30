#!/usr/bin/env -S deno run --allow-read --allow-write --allow-run=deno
/**
 * Builds the generator registry: one JSON file for each published
 * generator, in the format of a shadcn registry item
 * (https://ui.shadcn.com/schema/registry-item.json).
 *
 * `skmtc clone` reads these files in place of a JSR download. An item has
 * the generator's source, the packages it imports and the generators it
 * imports. It has no test file: the files are the ones `mod.ts` reaches.
 *
 * Output, under the folder given as the first argument (default `registry`):
 *   r/<name>.json            the current version
 *   r/<name>@<version>.json  the same item, for a clone of that version
 *   registry.json            the index, with no file contents
 *
 * A `r/<name>@<version>.json` that the folder already has stays as it is,
 * and `r/<name>.json` is then a copy of it. The Registry workflow builds
 * into a checkout of the `registry` branch, so the source of a published
 * version never changes.
 *
 * The packages come from the module graph that `deno info` resolves, and
 * not from the generator's `deno.json`: a generator can import a name that
 * only the root `deno.json` pins. A name that neither pins stops the build.
 */

import { dirname, fromFileUrl, join, relative, resolve, SEPARATOR } from '@std/path'

const ITEM_SCHEMA = 'https://ui.shadcn.com/schema/registry-item.json'
const REGISTRY_SCHEMA = 'https://ui.shadcn.com/schema/registry.json'
const HOMEPAGE = 'https://github.com/skmtc/skmtc-generators'

/** Files that ship beside the source when the generator has them. */
const EXTRA_FILES = ['README.md', 'LICENSE']

/** `deno.json` fields that only the repository uses. */
const REPO_ONLY_FIELDS = ['imports', 'publish', 'tasks']

export type GraphModule = {
  /** Path from the generator's folder, with `/` separators. */
  path: string
  /** Each specifier the module imports, as written. */
  imports: string[]
}

export type RegistryFile = {
  path: string
  type: 'registry:file'
  target: string
  content: string
}

export type RegistryItem = {
  $schema: string
  name: string
  type: 'registry:item'
  title: string
  description?: string
  /** Generators this one imports, as `@scope/name@version`. */
  registryDependencies: string[]
  /** The npm packages among `meta.skmtc.imports`, as `name@range`. */
  dependencies: string[]
  meta: {
    skmtc: {
      /** The generator id: the `name` of its `deno.json`. */
      id: string
      version: string
      /** An import-map entry for each package the source imports. */
      imports: Record<string, string>
    }
  }
  files: RegistryFile[]
}

/** `@scope/name/sub` gives `@scope/name`; `name/sub` gives `name`. */
export const toPackageKey = (specifier: string): string => {
  const parts = specifier.split('/')
  return specifier.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0]
}

const isRelative = (specifier: string): boolean => specifier.startsWith('.') || specifier.startsWith('/')

const isGenerator = (key: string): boolean => (key.split('/')[1] ?? '').startsWith('gen-')

const toVersion = (pin: string): string => pin.slice(pin.lastIndexOf('@') + 1)

const EXACT_VERSION = /^\d+\.\d+\.\d+$/

type ToItemArgs = {
  /** The generator's folder name, such as `gen-zod`. */
  folder: string
  /** The generator's parsed `deno.json`. */
  denoJson: Record<string, unknown>
  /** The `imports` of the generator's `deno.json`. */
  ownImports: Record<string, string>
  /** The `imports` of the repository's root `deno.json`. */
  rootImports: Record<string, string>
  modules: GraphModule[]
  /** File contents by path from the generator's folder. */
  contents: Record<string, string>
}

/** The registry item for one generator. Throws when an import has no pin. */
export const toItem = ({ folder, denoJson, ownImports, rootImports, modules, contents }: ToItemArgs): RegistryItem => {
  const id = String(denoJson.name)
  const version = String(denoJson.version)

  const keys = Array.from(
    new Set(modules.flatMap(({ imports }) => imports.filter(item => !isRelative(item)).map(toPackageKey)))
  )
    .filter(key => key !== id)
    .sort()

  const pins = keys.map(key => ({ key, pin: ownImports[key] ?? rootImports[key] }))
  const missing = pins.filter(({ pin }) => pin === undefined).map(({ key }) => key)

  if (missing.length > 0) {
    throw new Error(`${id} imports ${missing.join(', ')}, which no deno.json pins.`)
  }

  // The item of an imported generator is found by its exact version.
  const unpublished = pins.filter(
    ({ key, pin }) => isGenerator(key) && !(pin.startsWith('jsr:') && EXACT_VERSION.test(toVersion(pin)))
  )

  if (unpublished.length > 0) {
    throw new Error(
      `${id} imports ${unpublished.map(({ key }) => key).join(', ')} with no exact published version in its deno.json.`
    )
  }

  const unread = modules.map(({ path }) => path).filter(path => path !== 'deno.json' && contents[path] === undefined)

  if (unread.length > 0) {
    throw new Error(`${id} has no contents for ${unread.join(', ')}.`)
  }

  const imports = Object.fromEntries(pins.filter(({ key }) => !isGenerator(key)).map(({ key, pin }) => [key, pin]))

  const packageDenoJson = Object.fromEntries(
    Object.entries(denoJson).filter(([key]) => !REPO_ONLY_FIELDS.includes(key))
  )

  const paths = [
    ...modules.map(({ path }) => path).filter(path => path !== 'deno.json'),
    ...EXTRA_FILES.filter(path => contents[path] !== undefined)
  ].sort()

  const toFile = (path: string, content: string): RegistryFile => ({
    path: `${folder}/${path}`,
    type: 'registry:file',
    target: `~/${folder}/${path}`,
    content
  })

  const description = typeof denoJson.description === 'string' ? { description: denoJson.description } : {}

  return {
    $schema: ITEM_SCHEMA,
    name: folder,
    type: 'registry:item',
    title: id,
    ...description,
    registryDependencies: pins
      .filter(({ key }) => isGenerator(key))
      .map(({ key, pin }) => `${key}@${toVersion(pin)}`),
    dependencies: Object.values(imports)
      .filter(pin => pin.startsWith('npm:'))
      .map(pin => pin.slice('npm:'.length)),
    meta: { skmtc: { id, version, imports } },
    files: [
      toFile('deno.json', `${JSON.stringify(packageDenoJson, null, 2)}\n`),
      ...paths.map(path => toFile(path, contents[path]))
    ]
  }
}

const readJson = async (path: string): Promise<Record<string, unknown>> => {
  const parsed: unknown = JSON.parse(await Deno.readTextFile(path))

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error(`${path} is not a JSON object.`)
  }

  return Object.fromEntries(Object.entries(parsed))
}

const toImports = (denoJson: Record<string, unknown>): Record<string, string> => {
  const { imports } = denoJson

  if (typeof imports !== 'object' || imports === null) {
    return {}
  }

  return Object.fromEntries(
    Object.entries(imports).flatMap(([key, value]) => (typeof value === 'string' ? [[key, value]] : []))
  )
}

type InfoModule = { specifier: string; dependencies?: { specifier?: string }[] }

const isInfoGraph = (value: unknown): value is { modules: InfoModule[] } =>
  typeof value === 'object' && value !== null && 'modules' in value && Array.isArray(value.modules)

/** The modules `mod.ts` reaches inside the generator's folder. */
const readModules = async (generatorPath: string): Promise<GraphModule[]> => {
  const { success, stdout, stderr } = await new Deno.Command('deno', {
    args: ['info', '--json', 'mod.ts'],
    cwd: generatorPath,
    stdout: 'piped',
    stderr: 'piped'
  }).output()

  if (!success) {
    throw new Error(`deno info failed in ${generatorPath}: ${new TextDecoder().decode(stderr)}`)
  }

  const graph: unknown = JSON.parse(new TextDecoder().decode(stdout))

  if (!isInfoGraph(graph)) {
    throw new Error(`deno info gave no module list in ${generatorPath}.`)
  }

  const root = await Deno.realPath(generatorPath)
  const isInside = (file: string) => file.startsWith(`${root}${SEPARATOR}`)
  const local = graph.modules
    .filter(({ specifier }) => specifier.startsWith('file:'))
    .map(module => ({ ...module, file: fromFileUrl(module.specifier) }))

  // Another workspace member is reached by its package name. A relative
  // import that leaves the folder names a file that the item cannot hold.
  const outside = local
    .filter(({ file }) => isInside(file))
    .flatMap(({ file, dependencies = [] }) =>
      dependencies.flatMap(({ specifier }) =>
        specifier !== undefined && isRelative(specifier) && !isInside(resolve(dirname(file), specifier))
          ? [`${relative(root, file)} imports ${specifier}`]
          : []
      )
    )

  if (outside.length > 0) {
    throw new Error(`A file outside ${generatorPath} is imported by path: ${outside.join('; ')}.`)
  }

  return local
    .filter(({ file }) => isInside(file))
    .map(({ file, dependencies = [] }) => ({
      path: relative(root, file).split(SEPARATOR).join('/'),
      imports: dependencies.flatMap(({ specifier }) => (specifier === undefined ? [] : [specifier]))
    }))
}

const readIfPresent = async (path: string): Promise<string | undefined> => {
  try {
    return await Deno.readTextFile(path)
  } catch (error) {
    if (error instanceof Deno.errors.NotFound) return undefined
    throw error
  }
}

type BuildItemArgs = {
  repoPath: string
  folder: string
  rootImports: Record<string, string>
}

/** The item for the generator in `folder`, or `undefined` when it is private. */
const buildItem = async ({ repoPath, folder, rootImports }: BuildItemArgs): Promise<RegistryItem | undefined> => {
  const generatorPath = join(repoPath, folder)
  const denoJson = await readJson(join(generatorPath, 'deno.json'))

  if (denoJson.private === true) {
    return undefined
  }

  const modules = await readModules(generatorPath)
  const paths = [...modules.map(({ path }) => path), ...EXTRA_FILES]
  const read = await Promise.all(
    paths.map(async path => ({ path, content: await readIfPresent(join(generatorPath, path)) }))
  )

  return toItem({
    folder,
    denoJson,
    ownImports: toImports(denoJson),
    rootImports,
    modules,
    contents: Object.fromEntries(read.flatMap(({ path, content }) => (content === undefined ? [] : [[path, content]])))
  })
}

const writeJson = async (path: string, value: unknown) => {
  await Deno.mkdir(dirname(path), { recursive: true })
  await Deno.writeTextFile(path, `${JSON.stringify(value, null, 2)}\n`)
}

if (import.meta.main) {
  const repoPath = join(dirname(fromFileUrl(import.meta.url)), '..')
  const outPath = resolve(Deno.args[0] ?? 'registry')
  const root = await readJson(join(repoPath, 'deno.json'))
  const rootImports = toImports(root)
  const workspace = Array.isArray(root.workspace) ? root.workspace.map(String) : []
  const folders = workspace.map(path => path.replace(/^\.\//, '')).filter(folder => folder.startsWith('gen-'))

  const built = await Promise.all(folders.map(folder => buildItem({ repoPath, folder, rootImports })))
  const fromSource = built
    .flatMap(item => (item === undefined ? [] : [item]))
    .sort((a, b) => a.name.localeCompare(b.name))

  // A version that the output folder already has is never built again: main
  // can change a generator's source with no new version, and two clones of
  // one version must get the same source.
  const items: RegistryItem[] = []

  for (const item of fromSource) {
    const versionPath = join(outPath, 'r', `${item.name}@${item.meta.skmtc.version}.json`)
    const published = await readIfPresent(versionPath)

    if (published === undefined) {
      await writeJson(versionPath, item)
    }

    const current: RegistryItem = published === undefined ? item : JSON.parse(published)
    await writeJson(join(outPath, 'r', `${item.name}.json`), current)
    items.push(current)
  }

  await writeJson(join(outPath, 'registry.json'), {
    $schema: REGISTRY_SCHEMA,
    name: 'skmtc',
    homepage: HOMEPAGE,
    items: items.map(({ $schema: _schema, files, ...item }) => ({
      ...item,
      files: files.map(({ content: _content, ...file }) => file)
    }))
  })

  for (const { title, meta, files, registryDependencies } of items) {
    console.log(`${title}@${meta.skmtc.version}: ${files.length} files, needs ${registryDependencies.join(', ') || 'no generator'}`)
  }
}

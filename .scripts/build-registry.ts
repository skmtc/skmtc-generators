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
 * An item must hold the source that JSR has for that version. So the
 * Publish workflow builds the registry, after `release.ts` and from the
 * same files: `--released <file>` names the file in which the release
 * listed what it published, and only those generators are built. The
 * release bumps the dependents of a package in the runner and commits
 * nothing, so main does not have every version that JSR has.
 *
 * A `r/<name>@<version>.json` that the folder already has stays as it is,
 * and `r/<name>.json` is then a copy of it. The workflow builds into a
 * checkout of the `registry` branch, so a published version never changes.
 *
 * With no `--released`, each public generator is built. The Registry
 * workflow does this on a pull request, into a new folder, as a check.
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
const EXTRA_FILES = ['README.md', 'LICENSE', 'LICENSE.md']

/**
 * The folder of the files that a user copies into a project: the
 * hand-written code that the generated code imports. No module imports
 * them, so `mod.ts` does not reach them, and the README of the generator
 * tells the user to copy them. An item has each file under this folder.
 */
const BASE_FILES_FOLDER = 'base-files'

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

/** `node:path`, `npm:zod@4`, `https://…`: a specifier that needs no import-map entry. */
const hasScheme = (specifier: string): boolean => /^[a-z][a-z0-9+.-]*:/i.test(specifier)

const toVersion = (pin: string): string => pin.slice(pin.lastIndexOf('@') + 1)

const EXACT_VERSION = /^\d+\.\d+\.\d+$/

/** Whether `version` is lower than `other`, by major, minor and patch. */
export const isLower = (version: string, other: string): boolean => {
  const [left, right] = [version, other].map(each => each.split('.').map(part => Number.parseInt(part, 10)))
  const index = left.findIndex((part, at) => part !== right[at])
  return index !== -1 && left[index] < right[index]
}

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
  /**
   * The generators of this workspace, by package name. Only these are
   * registry dependencies: another package whose name starts with `gen-`
   * is a package like any other.
   */
  generators: Record<string, { isPrivate: boolean }>
}

/** The registry item for one generator. Throws when an import has no pin. */
export const toItem = ({
  folder,
  denoJson,
  ownImports,
  rootImports,
  modules,
  contents,
  generators
}: ToItemArgs): RegistryItem => {
  const id = String(denoJson.name)
  const version = String(denoJson.version)
  const isGenerator = (key: string): boolean => key in generators

  // `skmtc clone` writes the item into the folder named after the package.
  if (!id.endsWith(`/${folder}`)) {
    throw new Error(`The folder ${folder} holds ${id}: the folder must have the name of the package.`)
  }

  // The package's key when a deno.json pins it. If not, the specifier as
  // written, for a subpath that is pinned by itself (`@std/fmt/colors`).
  const isPinned = (key: string): boolean => key in ownImports || key in rootImports
  const toKey = (specifier: string): string => {
    const packageKey = toPackageKey(specifier)
    return isPinned(packageKey) || !isPinned(specifier) ? packageKey : specifier
  }

  const keys = Array.from(
    new Set(
      modules.flatMap(({ imports }) => imports.filter(item => !isRelative(item) && !hasScheme(item)).map(toKey))
    )
  )
    .filter(key => key !== id)
    .sort()

  const pins = keys.map(key => ({ key, pin: ownImports[key] ?? rootImports[key] }))
  const missing = pins.filter(({ pin }) => pin === undefined).map(({ key }) => key)

  if (missing.length > 0) {
    throw new Error(`${id} imports ${missing.join(', ')}, which no deno.json pins.`)
  }

  const privateGenerators = keys.filter(key => generators[key]?.isPrivate === true)

  if (privateGenerators.length > 0) {
    throw new Error(`${id} imports ${privateGenerators.join(', ')}, which is private and has no registry item.`)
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
    ...EXTRA_FILES.filter(path => contents[path] !== undefined),
    ...Object.keys(contents).filter(path => path.startsWith(`${BASE_FILES_FOLDER}/`))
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

/** Each file under `folder` of the generator, in subfolders too, as a path from the generator's folder. */
const readFilePaths = async (generatorPath: string, folder: string): Promise<string[]> => {
  const entries: Deno.DirEntry[] = []

  try {
    for await (const entry of Deno.readDir(join(generatorPath, folder))) {
      entries.push(entry)
    }
  } catch (error) {
    if (error instanceof Deno.errors.NotFound) return []
    throw error
  }

  const nested = await Promise.all(
    entries.map(entry =>
      entry.isDirectory ? readFilePaths(generatorPath, `${folder}/${entry.name}`) : [`${folder}/${entry.name}`]
    )
  )

  return nested.flat()
}

type BuildItemArgs = {
  repoPath: string
  folder: string
  rootImports: Record<string, string>
  generators: Record<string, { isPrivate: boolean }>
}

/** The item for the generator in `folder`. */
const buildItem = async ({ repoPath, folder, rootImports, generators }: BuildItemArgs): Promise<RegistryItem> => {
  const generatorPath = join(repoPath, folder)
  const denoJson = await readJson(join(generatorPath, 'deno.json'))

  const modules = await readModules(generatorPath)
  const baseFiles = await readFilePaths(generatorPath, BASE_FILES_FOLDER)
  const paths = [...modules.map(({ path }) => path), ...EXTRA_FILES, ...baseFiles]
  const read = await Promise.all(
    paths.map(async path => ({ path, content: await readIfPresent(join(generatorPath, path)) }))
  )

  return toItem({
    folder,
    denoJson,
    ownImports: toImports(denoJson),
    rootImports,
    modules,
    contents: Object.fromEntries(read.flatMap(({ path, content }) => (content === undefined ? [] : [[path, content]]))),
    generators
  })
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isRegistryItem = (value: unknown): value is RegistryItem =>
  isRecord(value) &&
  typeof value.name === 'string' &&
  Array.isArray(value.files) &&
  Array.isArray(value.registryDependencies) &&
  isRecord(value.meta) &&
  isRecord(value.meta.skmtc) &&
  typeof value.meta.skmtc.id === 'string' &&
  typeof value.meta.skmtc.version === 'string'

/** An item file of the output folder. `undefined` when there is none. */
const readItem = async (path: string): Promise<RegistryItem | undefined> => {
  const text = await readIfPresent(path)

  if (text === undefined) {
    return undefined
  }

  const parsed: unknown = JSON.parse(text)

  if (!isRegistryItem(parsed)) {
    throw new Error(`${path} is not a registry item of this format.`)
  }

  return parsed
}

type ToReleasedArgs = {
  /** The text of the file that `release.ts` writes: one `@scope/name@version` on each line. */
  text: string
}

/** Package name → the version that the release published. */
export const toReleased = ({ text }: ToReleasedArgs): Map<string, string> =>
  new Map(
    text
      .split('\n')
      .map(line => line.trim())
      .filter(line => line !== '')
      .map((line): [string, string] => [line.slice(0, line.lastIndexOf('@')), line.slice(line.lastIndexOf('@') + 1)])
  )

const writeJson = async (path: string, value: unknown) => {
  await Deno.mkdir(dirname(path), { recursive: true })
  await Deno.writeTextFile(path, `${JSON.stringify(value, null, 2)}\n`)
}

if (import.meta.main) {
  const repoPath = join(dirname(fromFileUrl(import.meta.url)), '..')
  const releasedAt = Deno.args.indexOf('--released')
  const releasedPath = releasedAt === -1 ? undefined : Deno.args[releasedAt + 1]
  const [outArg] = Deno.args.filter(
    (arg, index) => !arg.startsWith('--') && (releasedAt === -1 || index !== releasedAt + 1)
  )
  const outPath = resolve(outArg ?? 'registry')

  if (releasedAt !== -1 && releasedPath === undefined) {
    throw new Error('--released needs the path of the file that release.ts wrote.')
  }

  const root = await readJson(join(repoPath, 'deno.json'))
  const rootImports = toImports(root)
  const workspace = Array.isArray(root.workspace) ? root.workspace.map(String) : []
  const folders = workspace.map(path => path.replace(/^\.\//, '')).filter(folder => folder.startsWith('gen-'))
  const members = await Promise.all(
    folders.map(async folder => ({ folder, denoJson: await readJson(join(repoPath, folder, 'deno.json')) }))
  )
  const generators = Object.fromEntries(
    members.map(({ denoJson }) => [String(denoJson.name), { isPrivate: denoJson.private === true }])
  )
  const released =
    releasedPath === undefined ? undefined : toReleased({ text: await Deno.readTextFile(releasedPath) })

  // With --released: only the generators that this release published. If
  // not, each public generator, as a check that every item can be built.
  const toBuild = members.filter(({ denoJson }) =>
    released === undefined ? denoJson.private !== true : released.has(String(denoJson.name))
  )
  // Each generator on its own: one that cannot be built must not stop the
  // items of the others. The tree of a release is only in its runner, so an
  // item that is not written now cannot be built later.
  const failures: string[] = []

  for (const { folder } of toBuild) {
    try {
      const item = await buildItem({ repoPath, folder, rootImports, generators })
      const { id, version } = item.meta.skmtc
      const publishedVersion = released?.get(id)

      // The release wrote the version into deno.json before it published.
      if (publishedVersion !== undefined && publishedVersion !== version) {
        throw new Error(`The release published ${id}@${publishedVersion}, and its deno.json has ${version}.`)
      }

      // A version file is written one time. A later run never changes it.
      const versionPath = join(outPath, 'r', `${item.name}@${version}.json`)
      const current = (await readItem(versionPath)) ?? item
      await writeJson(versionPath, current)

      // The newest version, also after a release of an older line.
      const newestPath = join(outPath, 'r', `${item.name}.json`)
      const newest = await readItem(newestPath)
      if (newest === undefined || !isLower(version, newest.meta.skmtc.version)) {
        await writeJson(newestPath, current)
      }

      console.log(`${id}@${version}: ${current.files.length} files`)
    } catch (error) {
      failures.push(`${folder}: ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  // The index names the current item of each generator that the folder has,
  // also the ones that this run did not build.
  const names: string[] = []
  await Deno.mkdir(join(outPath, 'r'), { recursive: true })
  for await (const entry of Deno.readDir(join(outPath, 'r'))) {
    if (entry.isFile && entry.name.endsWith('.json') && !entry.name.includes('@')) names.push(entry.name)
  }
  const items = await Promise.all(names.sort().map(name => readItem(join(outPath, 'r', name))))

  await writeJson(join(outPath, 'registry.json'), {
    $schema: REGISTRY_SCHEMA,
    name: 'skmtc',
    homepage: HOMEPAGE,
    items: items
      .flatMap(item => (item === undefined ? [] : [item]))
      .map(({ $schema: _schema, files, ...item }) => ({
        ...item,
        files: files.map(({ content: _content, ...file }) => file)
      }))
  })

  if (failures.length > 0) {
    console.error(`No item was built for:\n  ${failures.join('\n  ')}`)
    Deno.exit(1)
  }
}

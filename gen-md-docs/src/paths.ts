import { camelCase } from '@skmtc/core/strings'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { OasDocument } from '@skmtc/core/OasDocument'
import type { OasOperation } from '@skmtc/core/OasOperation'

type ToDocumentPathArgs = {
  context: GenerateContextType
  operation: OasOperation
}

/**
 * The path of an operation's document: its {@link toDocsExportPath}, unless
 * an operation before it in the document takes that path already. Different
 * operations can share one, as `/pets` and `/pets/` do, or `/pets/{id}` and
 * `/pets/id`. Each one after the first gets `-2`, `-3` and so on, in the
 * document's order, as in `@/docs/pets-GET-2.md`. No path ends in a digit
 * otherwise, as the method comes last, so the suffix makes every path unique.
 *
 * That number depends only on the document, so `settings.skip` does not change
 * it. Two paths that differ only in case (`/pets` and `/Pets`) are one file on
 * macOS and Windows. When the run writes both, the second one gets the next
 * number that is free. An operation that the run leaves out takes no path.
 */
export const toDocumentPath = ({ context, operation }: ToDocumentPathArgs): string => {
  const document = context.document.value
  const uses = documentUses.get(document) ?? toDocumentUses(document)
  const written = runPaths.get(context) ?? new Map<string, OasOperation>()
  const use = uses.get(operation)

  documentUses.set(document, uses)
  runPaths.set(context, written)

  if (use === undefined) {
    throw new Error(`${operation.method.toUpperCase()} ${operation.path} is not one of the document's operations`)
  }

  const path = toFreePath({ written, operation, use })

  written.set(path.toLowerCase(), operation)

  return path
}

/** For each parsed document, by operation: 1 for the first one of its path, 2 for the second, and so on. */
const documentUses = new WeakMap<OasDocument, Map<OasOperation, number>>()

/** For each run, by the path of a document in lower case: the operation that has it. */
const runPaths = new WeakMap<GenerateContextType, Map<string, OasOperation>>()

/** How many operations of `document`, up to and with each one, have its path. */
const toDocumentUses = (document: OasDocument): Map<OasOperation, number> => {
  const uses = new Map<string, number>()

  return new Map(
    document.operations.map(operation => {
      const path = toDocsExportPath(operation)
      const use = (uses.get(path) ?? 0) + 1

      uses.set(path, use)

      return [operation, use]
    })
  )
}

type ToFreePathArgs = {
  written: ReadonlyMap<string, OasOperation>
  operation: OasOperation
  /** The first number to try. `1` is the path with no number. */
  use: number
}

/** The path with the first number from `use` that no other operation of the run has. */
const toFreePath = ({ written, operation, use }: ToFreePathArgs): string => {
  const base = toDocsExportPath(operation)
  const path = use === 1 ? base : base.replace(/\.md$/, `-${use}.md`)
  const holder = written.get(path.toLowerCase())

  return holder === undefined || holder === operation ? path : toFreePath({ written, operation, use: use + 1 })
}

/**
 * The export path for an operation's documentation — grouped into a folder by
 * its first tag, named as the path (each segment camelCased, joined by hyphens)
 * with the upper-cased method last, e.g.
 * `@/docs/actions/repos-owner-repo-actions-runs-runId-rerun-POST.md`.
 * The root path `/` has no segments, so it is named `root`. Untagged operations
 * land directly under `@/docs`.
 */
export const toDocsExportPath = (operation: OasOperation): string => {
  const name = `${toPathName(operation.path) || 'root'}-${operation.method.toUpperCase()}.md`
  const tag = operation.tags[0]

  return tag ? `@/docs/${toKebabCase(tag)}/${name}` : `@/docs/${name}`
}

/**
 * The path as hyphen-joined segments, each camelCased so a multi-word path
 * parameter reads as one word — `{run_id}` → `runId`, not `run-id`.
 */
const toPathName = (path: string): string =>
  path
    .split('/')
    .map(segment => segment.replace(/[{}]/g, ''))
    .filter(segment => segment !== '')
    .map(segment => camelCase(segment))
    .join('-')

/** Kebab-case for a tag folder: case boundaries and non-alphanumerics, lower-cased. */
export const toKebabCase = (input: string): string =>
  input
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase()

/**
 * The folder the whole command tree is written to. A clone that writes
 * elsewhere changes this one constant.
 */
export const CLI_ROOT = '@/cli'

/** The root of the command tree: the program, `cli`, in `@/cli/index.generated.ts`. */
export const PROGRAM_IDENTIFIER = 'cli'
export const PROGRAM_FILE = `${CLI_ROOT}/index.generated.ts`

/**
 * The identity of `DefaultPlaces`, which the engine keeps one of for a
 * document. No run inserts it, so the file is never written.
 */
export const DEFAULT_PLACES_IDENTIFIER = 'defaultPlaces'
export const DEFAULT_PLACES_FILE = `${CLI_ROOT}/default-places.ts`

/**
 * The base files the generated code imports (spec §6.2). They are not
 * generated: the project holds them. The request itself is the SDK's:
 * `@skmtc/gen-sdk` names its files.
 */
export const LIB_PARSE = `${CLI_ROOT}/lib/parse.ts`
export const LIB_SCHEMA = `${CLI_ROOT}/lib/schema.ts`
export const LIB_RUN = `${CLI_ROOT}/lib/run.ts`
export const LIB_EXIT = `${CLI_ROOT}/lib/exit.ts`
export const LIB_REQUEST = `${CLI_ROOT}/lib/request.ts`
export const LIB_LAZY = `${CLI_ROOT}/lib/lazy.ts`
export const LIB_VALUES = `${CLI_ROOT}/lib/values.ts`
export const LIB_BODY = `${CLI_ROOT}/lib/body.ts`
export const LIB_OUTPUT = `${CLI_ROOT}/lib/output.ts`
export const LIB_PROGRESS = `${CLI_ROOT}/lib/progress.ts`
export const LIB_PROMPT = `${CLI_ROOT}/lib/prompt.ts`
export const LIB_DOCS = `${CLI_ROOT}/lib/docs.ts`

/**
 * The `docs` command (spec §5.11): the index of the docs pages, `docsCommand`,
 * in `@/cli/docs.generated.ts`. `docs` is its name on the command line.
 */
export const DOCS_NAME = 'docs'

/**
 * The children of the `docs` command, as the base file `docs.ts` has them
 * (spec R53). A command of the API whose first word is one of them is typed
 * after `--`: `docs -- search issues`.
 */
export const DOCS_CHILDREN = ['search']
export const DOCS_IDENTIFIER = 'docsCommand'
export const DOCS_FILE = `${CLI_ROOT}/docs.generated.ts`

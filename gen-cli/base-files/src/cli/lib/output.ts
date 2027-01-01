/**
 * Writes a response to stdout or stderr, and returns the exit code
 * (spec R31 to R35).
 *
 * Adapted from cloudflare/cf `packages/cli/src/lib/output.ts` and the
 * response reading in `packages/cli/src/api/fetch.ts`. Copyright (c) 2020
 * Cloudflare, Inc. Licensed under MIT or Apache-2.0. Not taken: colors, and
 * cf's envelope rule.
 *
 * A body prints as it is. An API that wraps each response, as Cloudflare's
 * does with `{ success, errors, result, result_info }`, needs its own rule:
 * the project changes its copy of this file.
 */
import process from 'node:process'
import { EXIT } from './exit.ts'
import { type BuiltRequest, REDACTED } from '@/sdk/lib/request.ts'

/** A stream that output goes to. */
type OutputStream = {
  isTTY?: boolean
  write(text: string | Uint8Array): boolean
}

/** JSON, indented when the stream is a terminal and on one line when it is not (spec R31). */
export const printJson = (value: unknown, stream: OutputStream = process.stdout): void => {
  stream.write(`${JSON.stringify(value, null, stream.isTTY ? 2 : undefined)}\n`)
}

/** Arguments for {@link printDryRun}. */
type PrintDryRunArgs = {
  request: BuiltRequest
  /**
   * The path of each body property that prints as `<redacted>`, as a generated
   * command of cf names them: `[['token'], ['authenticate', 'password']]`.
   */
  sensitiveBodyPaths?: string[][]
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/**
 * `value` with the property at `path` masked. In an array on the way, each
 * item is masked. Adapted from `redactDryRunBody` in cloudflare/cf
 * `packages/cli/src/lib/dry-run.ts`.
 */
const maskAt = (value: unknown, path: string[]): unknown => {
  const [key, ...rest] = path

  if (Array.isArray(value)) {
    return value.map((item) => maskAt(item, path))
  }

  if (key === undefined || !isRecord(value) || value[key] === undefined) {
    return value
  }

  return { ...value, [key]: rest.length === 0 ? REDACTED : maskAt(value[key], rest) }
}

/** `--dry-run` (spec R23, R24): prints the request with secrets masked, sends nothing, and exits 0. */
export const printDryRun = ({ request, sensitiveBodyPaths = [] }: PrintDryRunArgs): never => {
  const { body, ...rest } = request.printable

  printJson(body === undefined ? rest : { ...rest, body: sensitiveBodyPaths.reduce(maskAt, body) })

  return process.exit(EXIT.ok)
}

/** Whether a media type is JSON: `application/json`, or any `+json` type. */
const isJson = (contentType: string): boolean => /^application\/(.+\+)?json\b/.test(contentType)

/** A body as JSON when it is JSON, else as text. */
const readBody = async (response: Response): Promise<unknown> => {
  const text = await response.text()

  if (text === '') {
    return undefined
  }

  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

/** How {@link printResponse} writes a body. */
export type PrintOptions = {
  /** `--text` (spec R33a): a binary body as UTF-8 text. */
  text: boolean
}

/**
 * Writes the body of a response and returns the exit code:
 *
 * - 2xx with JSON: the body to stdout (R31). 2xx with no body or a `null`
 *   body: nothing (R32).
 * - 2xx text: stdout as it is. 2xx binary: bytes to stdout, but not to a
 *   terminal, which exits 2 (R33). With `--text`, UTF-8 text to stdout,
 *   also to a terminal (R33a).
 * - Any other status: `{ status, body }` to stderr, exit 1 (R34).
 */
export const printResponse = async (response: Response, { text }: PrintOptions = { text: false }): Promise<number> => {
  if (!response.ok) {
    printJson({ status: response.status, body: await readBody(response) }, process.stderr)

    return EXIT.api
  }

  const contentType = response.headers.get('content-type')?.toLowerCase() ?? ''

  if (response.status === 204) {
    return EXIT.ok
  }

  if (isJson(contentType) || contentType === '') {
    const body = await readBody(response)

    if (body !== undefined && body !== null) {
      printJson(body)
    }

    return EXIT.ok
  }

  // As cf's `--text`: the bytes decoded as UTF-8.
  if (contentType.startsWith('text/') || text) {
    process.stdout.write(await response.text())

    return EXIT.ok
  }

  if (process.stdout.isTTY) {
    process.stderr.write(`The response is binary (${contentType}). Redirect stdout to a file.\n`)

    return EXIT.usage
  }

  process.stdout.write(new Uint8Array(await response.arrayBuffer()))

  return EXIT.ok
}

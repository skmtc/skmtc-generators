/**
 * Scalar / format → TypeScript type mapping for `gen-typescript`.
 *
 * The mapping is keyed on the `format` field of an `OasString`, such as
 * `'date-time'` or `'email'`.
 *
 * By default every well-known format-keyed string resolves to `string`,
 * but for `binary`: that is the content of a file, so it resolves to
 * `Blob`, which a `File` also is. Unknown format keys
 * resolve to `unknown` so users get a type-checking nudge to configure
 * the mapping rather than silently emitting plain `string`.
 *
 * The map is module-level mutable state that every entry shares, and
 * {@link toTypescriptEntry} writes its `scalars` to it when called. Code
 * generators are typically invoked once per process so this is safe; if
 * you need different scalar maps in one process, call
 * {@link resetCustomScalars} and then {@link setCustomScalars} before each
 * run, and do not overlap the runs.
 */

const defaults: Record<string, string> = {
  // OpenAPI well-known string formats — preserve string mapping.
  'date-time': 'string',
  'date': 'string',
  'time': 'string',
  'email': 'string',
  'uri': 'string',
  'url': 'string',
  'uuid': 'string',
  'hostname': 'string',
  'ipv4': 'string',
  'ipv6': 'string',
  // The content of a file. gen-zod checks it with `z.file()`.
  'binary': 'Blob',
  'byte': 'string',
  'password': 'string',
  // Not a format that OpenAPI defines; kept so `format: id` stays `string`.
  'id': 'string'
}

/**
 * Internal state. Reset to `defaults` on every call to
 * {@link setCustomScalars} with `replace: true`.
 */
let scalarMap: Record<string, string> = { ...defaults }

/**
 * Look up the configured TS type for a given `format` key.
 *
 * Returns `undefined` if `format` is not provided. Returns `'unknown'`
 * for unrecognized format keys (`unknown` rather than `any`).
 */
export const getCustomScalar = (format: string | undefined): string | undefined => {
  if (format === undefined) return undefined
  // `in` would match a key of `Object.prototype`, such as `toString`.
  if (Object.hasOwn(scalarMap, format)) return scalarMap[format]
  return 'unknown'
}

/**
 * Configure the scalar map.
 *
 * By default merges the supplied entries on top of the existing map
 * (preserving defaults). Pass `{ replace: true }` to wipe defaults and
 * start fresh.
 *
 * @example
 * setCustomScalars({ duration: 'string' })
 */
export const setCustomScalars = (
  scalars: Record<string, string>,
  options: { replace?: boolean } = {}
): void => {
  if (options.replace) {
    scalarMap = { ...scalars }
  } else {
    scalarMap = { ...scalarMap, ...scalars }
  }
}

/**
 * Restores the scalar map to defaults. Primarily useful in tests.
 */
export const resetCustomScalars = (): void => {
  scalarMap = { ...defaults }
}

/**
 * Returns a snapshot of the current scalar map. For inspection / tests.
 */
export const getCustomScalarMap = (): Readonly<Record<string, string>> => {
  return { ...scalarMap }
}

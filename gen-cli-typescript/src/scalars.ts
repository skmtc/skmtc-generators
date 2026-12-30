/**
 * Scalar / format → TypeScript type mapping for `gen-typescript`.
 *
 * The mapping is keyed on the `format` field of an `OasString`. Both the
 * OpenAPI side (where `format` is `'date-time'`, `'email'`, etc.) and the
 * GraphQL side (where the SKMTC GraphQL parser puts the scalar's name in
 * `format`, e.g. `'DateTime'`, `'JSON'`) flow through the same map.
 *
 * Defaults preserve historical OpenAPI behavior — every well-known
 * format-keyed string still resolves to `string`. Unknown format keys
 * (which is how custom GraphQL scalars arrive) resolve to `unknown` so
 * users get a type-checking nudge to configure the mapping rather than
 * silently emitting plain `string`.
 *
 * The map is module-level mutable state. Code generators are typically
 * invoked once per process so this is safe; if you need parallel
 * generations with different scalar maps in-process, instantiate via
 * {@link toTypescriptEntry} which snapshots the configuration into the
 * projection.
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
  // The content of a file: bytes, not text. `File` is a `Blob`, so a caller can give either.
  'binary': 'Blob',
  'byte': 'string',
  'password': 'string',
  // SKMTC GraphQL parser uses these for built-in scalars that map to
  // string at the wire level.
  'id': 'string'
}

/** Options for {@link ScalarTypes.set}. */
type SetScalarsOptions = {
  /** `true`: the given entries replace the defaults. Else they are merged on top of them. */
  replace?: boolean
}

/**
 * The TypeScript type of each string `format`. One instance, {@link scalarTypes},
 * holds the map of the process: see the note on its state above.
 */
export class ScalarTypes {
  #byFormat: Record<string, string> = { ...defaults }

  /**
   * The type of a `format`. A format that is not in the map is `unknown`:
   * a custom GraphQL scalar arrives so, and `unknown` asks the user to
   * configure it.
   */
  get(format: string): string {
    // `in` would match a key of `Object.prototype`, such as `toString`.
    return Object.hasOwn(this.#byFormat, format) ? this.#byFormat[format] : 'unknown'
  }

  /**
   * Adds entries to the map, or replaces it.
   *
   * @example
   * scalarTypes.set({ DateTime: 'string', JSON: 'unknown', BigInt: 'bigint' })
   */
  set(scalars: Record<string, string>, { replace = false }: SetScalarsOptions = {}): void {
    this.#byFormat = replace ? { ...scalars } : { ...this.#byFormat, ...scalars }
  }

  /** Restores the defaults. For tests. */
  reset(): void {
    this.#byFormat = { ...defaults }
  }

  /** A copy of the map. For inspection and tests. */
  snapshot(): Readonly<Record<string, string>> {
    return { ...this.#byFormat }
  }
}

/** The scalar map of this process. */
export const scalarTypes: ScalarTypes = new ScalarTypes()

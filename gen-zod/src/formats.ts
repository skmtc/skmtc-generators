/**
 * The string formats gen-zod checks, each with the Zod 4 schema that checks
 * it. This is the list of formats that gen-valibot, gen-arktype and
 * gen-effect-schema follow: the `formats.ts` of each maps the formats of this
 * list that its library has an exact check for, and says why it leaves out
 * the others.
 *
 * | format      | Zod 4 schema                        |
 * | ----------- | ----------------------------------- |
 * | `date-time` | `z.iso.datetime({ offset: true })`  |
 * | `date`      | `z.iso.date()`                      |
 * | `duration`  | `z.iso.duration()`                  |
 * | `email`     | `z.email()`                         |
 * | `uri`       | `z.url()`                           |
 * | `uuid`      | `z.guid()`                          |
 * | `ipv4`      | `z.ipv4()`                          |
 * | `ipv6`      | `z.ipv6()`                          |
 *
 * Every other format stays `z.string()`. Some of them on purpose:
 *
 * - `uri-template`, `uri-reference`: Zod 4 has no check for them.
 * - `time`: RFC 3339 `full-time` has an offset, and `z.iso.time()` refuses one.
 *
 * `uuid` is `z.guid()`, not `z.uuid()`: JSON Schema's `uuid` is the RFC 4122
 * layout of hex digits, and `z.uuid()` also checks RFC 9562's version and
 * variant digits, so it refuses an id such as
 * `00000000-0000-0000-0000-000000000001`.
 *
 * Each schema here is in zod 4.1.12, the oldest zod 4 the typecheck task
 * holds. `date-time` passes `offset: true` because RFC 3339 allows an offset
 * such as `+02:00`, and `z.iso.datetime()` refuses one without it.
 *
 * A `Map`, not an object: a format named `constructor` would read
 * `Object.prototype` from an object.
 */
export const formatSchemas: ReadonlyMap<string, string> = new Map([
  ['date-time', 'z.iso.datetime({ offset: true })'],
  ['date', 'z.iso.date()'],
  ['duration', 'z.iso.duration()'],
  ['email', 'z.email()'],
  ['uri', 'z.url()'],
  ['uuid', 'z.guid()'],
  ['ipv4', 'z.ipv4()'],
  ['ipv6', 'z.ipv6()'],
])

/**
 * The formats that a project sets: each with the Zod 4 schema to write for
 * it. They go over {@link formatSchemas}.
 *
 * Every entry shares this map, as gen-typescript's `scalars` map is shared:
 * {@link toZodEntry} writes its `formats` to it when called. A process
 * that runs two generations with different formats calls
 * {@link resetCustomFormats} and then {@link setCustomFormats} before each
 * run, and does not overlap the runs.
 */
const customFormats = new Map<string, string>()

/** The Zod 4 schema for `format`: the one a project set, or the one of {@link formatSchemas}. */
export const getFormatSchema = (format: string): string | undefined =>
  customFormats.get(format) ?? formatSchemas.get(format)

/**
 * Sets the Zod 4 schema to write for a format, over the defaults.
 *
 * @example
 * setCustomFormats({ binary: 'z.file()' })
 */
export const setCustomFormats = (formats: Record<string, string>): void => {
  Object.entries(formats).forEach(([format, schema]) => customFormats.set(format, schema))
}

/** Removes the formats that a project set. Mostly for tests. */
export const resetCustomFormats = (): void => {
  customFormats.clear()
}

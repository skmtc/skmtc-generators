import { toModelEntry } from '@skmtc/core/toModelEntry'
import type { DeclaredProjection } from '@skmtc/core/DeclaredProjection'
import { TsProjection } from './TsProjection.ts'
import { setCustomScalars } from './scalars.ts'
import { toEnrichmentSchema, type EnrichmentSchema } from './enrichments.ts'
import denoJson from '../deno.json' with { type: 'json' }

/**
 * Every projection class gen-typescript can insert. A generator that
 * inserts `TsProjection`, or renders with `toTsValue`, spreads this list
 * into its entry's `projections`.
 */
export const typescriptProjections: readonly DeclaredProjection[] = [TsProjection]

/**
 * Options for {@link toTypescriptEntry}.
 */
export type TypescriptEntryOptions = {
  /**
   * Map of `format` keys → emitted TypeScript type strings. Keys are
   * matched against the `format` field on `OasString` schemas, such as
   * `'date-time'` or `'email'`.
   *
   * Entries supplied here are merged on top of the built-in defaults;
   * pass `replaceScalars: true` to ignore defaults entirely.
   */
  scalars?: Record<string, string>
  /**
   * If true, the supplied `scalars` map replaces the built-in defaults
   * rather than merging on top of them.
   */
  replaceScalars?: boolean
}

/**
 * Factory that returns the gen-typescript model entry, optionally with
 * a configured scalar map.
 *
 * Calling this function applies the scalar configuration globally for
 * the gen-typescript module — typical usage runs a single generation
 * pipeline per process, so this is fine. If you need different scalar
 * maps in one process, call `resetCustomScalars()` and then
 * `setCustomScalars()` before each run, and do not overlap the runs.
 */
export const toTypescriptEntry = (options: TypescriptEntryOptions = {}) => {
  if (options.scalars !== undefined) {
    setCustomScalars(options.scalars, { replace: options.replaceScalars })
  }
  return toModelEntry<EnrichmentSchema>({
    id: denoJson.name,
    toEnrichmentSchema,
    projections: typescriptProjections,
    // Only `main`: a model has one type. Each reference to a model names
    // the type of `main`, and the one setting of a model is its name. The
    // run reports another variant as `notSupported`.
    isSupported({ variant }) {
      return variant === 'main'
    },
    transform({ context, ref }) {
      context.insert({ projection: TsProjection, ref })
    }
  })
}

/**
 * Default-config gen-typescript entry. Preserves the legacy export name
 * for backward compatibility — equivalent to `toTypescriptEntry()`.
 */
export const typescriptEntry = toTypescriptEntry()

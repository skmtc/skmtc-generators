import { toModelEntry } from '@skmtc/core/toModelEntry'
import type { DeclaredProjection } from '@skmtc/core/DeclaredProjection'
import { typescriptProjections } from "@skmtc/gen-typescript";
import { ZodProjection } from "./ZodProjection.ts";
import { setCustomFormats } from "./formats.ts";
import { toEnrichmentSchema, type EnrichmentSchema } from "./enrichments.ts";
import denoJson from "../deno.json" with { type: "json" };

/**
 * Every projection class gen-zod can insert: its own, and gen-typescript's,
 * for the type of a model in a cycle. A generator that inserts from gen-zod
 * spreads this list into its entry's `projections`.
 */
export const zodProjections: readonly DeclaredProjection[] = [
  ZodProjection,
  ...typescriptProjections,
];

/** Options for {@link toZodEntry}. */
export type ZodEntryOptions = {
  /**
   * The Zod 4 schema to write for a string format, by the `format` of the
   * schema: `{ binary: 'z.file()' }`. Each one goes over the default of
   * `src/formats.ts`. gen-typescript's `scalars` sets the type of the same
   * format: set both, so that the schema and the type agree.
   */
  formats?: Record<string, string>;
};

/**
 * The gen-zod entry, with the formats that a project sets.
 *
 * The formats apply to every gen-zod entry of the process (see
 * `src/formats.ts`).
 */
export const toZodEntry = (options: ZodEntryOptions = {}) => {
  if (options.formats !== undefined) {
    setCustomFormats(options.formats);
  }

  return toModelEntry<EnrichmentSchema>({
    id: denoJson.name,
    toEnrichmentSchema,
    projections: zodProjections,
    // Only `main`: a model has one schema. Each reference to a model names
    // the schema of `main`, and the one setting of a model is its name. The
    // run reports another variant as `notSupported`.
    isSupported({ variant }) {
      return variant === "main";
    },
    transform({ context, ref }) {
      context.insert({ projection: ZodProjection, ref });
    },
  });
};

/** The gen-zod entry with the default formats: `toZodEntry()`. */
export const zodEntry = toZodEntry();

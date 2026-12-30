import { toModelEntry } from '@skmtc/core/toModelEntry'
import type { DeclaredProjection } from '@skmtc/core/DeclaredProjection'
import { typescriptProjections } from '@skmtc/gen-cli-typescript'
import { ZodProjection } from "./ZodProjection.ts";
import { toEnrichmentSchema, type EnrichmentSchema } from "./enrichments.ts";
import denoJson from "../deno.json" with { type: "json" };

/**
 * Every projection class this generator can insert: its own, and those of
 * the gen-typescript clone, for the type of a model in a cycle. A generator
 * that inserts `ZodProjection` spreads this list into its entry's
 * `projections`.
 */
export const zodProjections: readonly DeclaredProjection[] = [
  ZodProjection,
  ...typescriptProjections,
];

export const zodEntry = toModelEntry<EnrichmentSchema>({
  id: denoJson.name,
  toEnrichmentSchema,
  projections: zodProjections,
  transform({ context, ref }) {
    context.insert({ projection: ZodProjection, ref });
  },
});

import { camelCase, decapitalize } from '@skmtc/core/strings'
import { sanitizeIdentifier, toTsModelProjectionBase } from '@skmtc/lang-typescript'
import type { EnrichmentSchema } from "./enrichments.ts";
import denoJson from "../deno.json" with { type: "json" };
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

/**
 * The options of a model. `{ coerce: true }` asks for the twin of the model
 * that reads text: a `$ref` under `coerce` asks for it (ZodRef). The twin is
 * a definition of its own, with a name and a file of its own.
 *
 * Only `true`, and never `false`: the options are part of the identity of a
 * definition, so each reading has one spelling.
 */
export type ZodOptions = { coerce: true } | undefined;

/**
 * The end of the name of a twin: `petFromString` for `pet`. A component
 * whose own name ends with it has the name and the file of the twin of
 * another component. Rename that component.
 */
export const COERCE_SUFFIX = "FromString";

export const ZodBase = toTsModelProjectionBase<EnrichmentSchema, ZodOptions>({
  id: denoJson.name,
  // The model's `name` enrichment, or a name from `refName`. `ref.refPath` is
  // passed too and is not read by default.
  toIdentifierName({ ref, enrichments, options }): string {
    const name = enrichments.subject
      .map(({ name }) => name)
      .valueOrElse(() => sanitizeIdentifier(decapitalize(camelCase(ref.refName))));

    return options?.coerce ? `${name}${COERCE_SUFFIX}` : name;
  },

  toIdentifierType: () => ({ type: "variable" }),

  // `this` is this base's config, so the file follows the base's own name. A projection
  // that overrides toIdentifierName keeps this file unless it overrides toExportPath too.
  toExportPath({ ref, enrichments, variant, options, toWorkspacePath }): WorkspacePath {
    const name = this.toIdentifierName({ ref, enrichments, variant, options });

    return toWorkspacePath(`@/types/${decapitalize(name)}.generated.ts`);
  },
});

import { toTsModelProjectionBase } from '@skmtc/lang-typescript'
import { ModelNames } from './naming.ts'
import type { EnrichmentSchema } from "./enrichments.ts";
import denoJson from "../deno.json" with { type: "json" };
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

export const ZodBase = toTsModelProjectionBase<EnrichmentSchema>({
  id: denoJson.name,

  // This clone's names keep each refName apart (see naming.ts).
  toIdentifierName({ ref }): string {
    return new ModelNames({ refName: ref.refName }).schemaName;
  },

  toIdentifierType: () => ({ type: "variable" }),

  // The file follows the refName, shared with the gen-typescript clone's type
  // (see naming.ts).
  toExportPath({ ref, toWorkspacePath }): WorkspacePath {
    return toWorkspacePath(new ModelNames({ refName: ref.refName }).path);
  },
});

import { toTsModelProjectionBase } from '@skmtc/lang-typescript'
import { ModelNames } from './naming.ts'
import type { EnrichmentSchema } from './enrichments.ts'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

export const TypescriptBase = toTsModelProjectionBase<EnrichmentSchema>({
  id: '@skmtc/gen-cli-typescript',

  // This clone: the gen-zod clone's naming (see naming.ts). Upstream's
  // capitalize(camelCase(refName)) drops `_`, so two of Cloudflare's refNames
  // got one name, and it leaves `2fa` as an invalid name.
  toIdentifierName({ ref }): string {
    return new ModelNames({ refName: ref.refName }).typeName
  },

  toIdentifierType: () => ({ type: 'type' }),

  // This clone: the gen-zod clone's file, as upstream gen-zod and
  // gen-typescript share one file (see naming.ts).
  toExportPath({ ref, toWorkspacePath }): WorkspacePath {
    return toWorkspacePath(new ModelNames({ refName: ref.refName }).path)
  }
})

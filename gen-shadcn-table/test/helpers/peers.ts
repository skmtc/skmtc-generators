import tanstackQueryEntry from '@skmtc/gen-tanstack-query-supabase-zod'
import zodEntry from '@skmtc/gen-zod'
import typescriptEntry from '@skmtc/gen-typescript'
import type { GeneratorEntry } from '@skmtc/test-support'

/**
 * The generators that gen-shadcn-table inserts from. Core needs the entry of each one in
 * the stack. A test names them in `settings.skip`, so its run writes only what
 * gen-shadcn-table inserts.
 */
export const peers: GeneratorEntry[] = [tanstackQueryEntry, zodEntry, typescriptEntry]

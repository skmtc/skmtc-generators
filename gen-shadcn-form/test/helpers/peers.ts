import shadcnSelectEntry from '@skmtc/gen-shadcn-select'
import tanstackQueryEntry from '@skmtc/gen-tanstack-query-supabase-zod'
import zodEntry from '@skmtc/gen-zod'
import typescriptEntry from '@skmtc/gen-typescript'
import type { GeneratorEntry } from '@skmtc/test-support'

/**
 * The generators that gen-shadcn-form inserts from. Core needs the entry of each one in
 * the stack. A test names them in `settings.skip`, so its run writes only what
 * gen-shadcn-form inserts.
 */
export const peers: GeneratorEntry[] = [shadcnSelectEntry, tanstackQueryEntry, zodEntry, typescriptEntry]

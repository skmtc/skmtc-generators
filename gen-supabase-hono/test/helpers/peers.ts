import zodEntry from '@skmtc/gen-zod'
import typescriptEntry from '@skmtc/gen-typescript'
import type { GeneratorEntry } from '@skmtc/test-support'

/**
 * The generators that gen-supabase-hono inserts from. Core needs the entry of each one in
 * the stack. A test names them in `settings.skip`, so its run writes only what
 * gen-supabase-hono inserts.
 */
export const peers: GeneratorEntry[] = [zodEntry, typescriptEntry]

import typescriptEntry from '@skmtc/gen-typescript'
import zodEntry from '@skmtc/gen-zod'
import type { GeneratorEntry } from '@skmtc/test-support'

/**
 * The generators that gen-hono inserts from: gen-zod, and gen-typescript,
 * which gen-zod inserts from. Core needs the entry of each one in the stack.
 * A test names them in `settings.skip`, so its run writes only what gen-hono
 * inserts.
 */
export const peers: GeneratorEntry[] = [zodEntry, typescriptEntry]

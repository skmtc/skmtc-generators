import kotlinJacksonEntry from '@skmtc/gen-kotlin-jackson'
import type { GeneratorEntry } from '@skmtc/test-support'

/**
 * The generators that gen-kotlin-spring inserts from. Core needs the entry of each one in
 * the stack. A test names them in `settings.skip`, so its run writes only what
 * gen-kotlin-spring inserts.
 */
export const peers: GeneratorEntry[] = [kotlinJacksonEntry]

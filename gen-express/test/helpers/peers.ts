import valibotEntry from '@skmtc/gen-valibot'
import typescriptEntry from '@skmtc/gen-typescript'
import type { GeneratorEntry } from '@skmtc/test-support'

/**
 * The generators that gen-express inserts from. Core needs the entry of each one in
 * the stack. A test names them in `settings.skip`, so its run writes only what
 * gen-express inserts.
 */
export const peers: GeneratorEntry[] = [valibotEntry, typescriptEntry]

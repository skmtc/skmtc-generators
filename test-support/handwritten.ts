// deno-lint-ignore-file skmtc/no-template-imports -- test code, not generator output: each constant is the whole text of a hand-written file, which a typecheck test writes to disk
/**
 * Files that a project writes by hand beside generated output, as source
 * text, for more than one package. A typecheck test writes them next to a
 * run's artifacts.
 */

/**
 * `src/lib/supabase.ts`: the Supabase client that the generated hooks of
 * `gen-tanstack-query-supabase-zod` import as `@/lib/supabase`. Needs
 * `@supabase/supabase-js` in the import map.
 */
export const supabaseClient = `import { createClient } from '@supabase/supabase-js'

export const supabase = createClient('http://localhost', 'key')
`

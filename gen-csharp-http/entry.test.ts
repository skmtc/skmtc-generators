/**
 * The entry loads alone. This file imports no other module of the
 * package or of gen-csharp-stj first, as a project does that installs
 * this generator only.
 *
 * The trap: this generator imports gen-csharp-stj by own paths
 * (`/CsStj`, `/CsStjProjection`), and not through its root. A cycle of
 * imports in gen-csharp-stj then fails when one of those modules is the
 * first one to load.
 */
import { assertEquals } from '@std/assert'
import csHttpEntry, { csHttpProjections } from './mod.ts'

Deno.test('the entry loads with no other import before it', () => {
  assertEquals(csHttpEntry.id, '@skmtc/gen-csharp-http')
  assertEquals(csHttpProjections.length, 2)
})

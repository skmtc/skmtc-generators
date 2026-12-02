/**
 * What each stock generator needs for a first run, beyond the generators it
 * inserts, and how the scorecard checks its output.
 *
 * The generators a generator inserts are not here: the scorecard reads them
 * from the imports of the generator's `deno.json`.
 */

/** The tool that compiles the output of a generator. */
export type Checker = 'deno' | 'python' | 'go' | 'kotlin'

export type Setup = {
  /** `settings` of `skmtc.config.json` that a run fails without. */
  settings?: Record<string, unknown>
  /** No checker: the scorecard only runs the generator. */
  check?: Checker
  /** What the output imports, for `deno check`: the module and its npm specifier. */
  imports?: Record<string, string>
  /** A folder of hand-written files that the output imports, from the root of the repository. They go beside the output. */
  baseFiles?: string
}

/** Python reads a dot in a file name as a package, so the suffix is off. */
const python = { generatedSuffix: '' }

/** The Kotlin generators need the package of the classes they write. */
const kotlin = {
  enrichments: {
    '@skmtc/gen-kotlin-jackson': { _generator: { basePackage: 'com.example.models' } },
    '@skmtc/gen-kotlin-spring': { _generator: { basePackage: 'com.example.api' } }
  }
}

/** By the folder of the generator. A generator with no entry needs nothing, and has no checker. */
export const setups: Record<string, Setup> = {
  'gen-typescript': { check: 'deno' },
  'gen-zod': { check: 'deno', imports: { zod: 'npm:zod@4.6.7' } },
  'gen-valibot': { check: 'deno', imports: { valibot: 'npm:valibot@1.5.0' } },
  'gen-arktype': { check: 'deno', imports: { arktype: 'npm:arktype@2.2.3' } },
  'gen-effect-schema': { check: 'deno', imports: { effect: 'npm:effect@4.1.4' } },
  'gen-pydantic': { settings: python, check: 'python', baseFiles: 'gen-pydantic/base-files' },
  'gen-typeddict': { settings: python, check: 'python' },
  'gen-httpx-pydantic': { settings: python },
  'gen-go-json': { check: 'go' },
  'gen-kotlin-jackson': { settings: kotlin, check: 'kotlin' },
  'gen-kotlin-spring': { settings: kotlin }
}

/** How many documents each checker compiles for one generator. `kotlinc` takes about 20 seconds for a document. */
export const compileLimits: Record<Checker, number> = { deno: 20, python: 20, go: 20, kotlin: 8 }

/** A run with more files than this is not compiled: one such document takes minutes. */
export const MAX_COMPILED_FILES = 400

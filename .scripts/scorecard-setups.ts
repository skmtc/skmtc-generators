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
  /**
   * The types a model generator writes when it gives up on a schema: for a
   * schema with no type, and for a form it has no code for. Each is in the
   * source of the generator. The coverage stage counts them in the output.
   */
  fallbacks?: RegExp[]
}

/**
 * `unknown` as a type, and not as the value of an enum (in quotes) or the
 * name of a property (before a colon). `TsUnknown`, `getCustomScalar` and
 * the empty `TsIntersection` write it, and `ArktypeUnknown`.
 */
const UNKNOWN = /(?<!['\w.])unknown(?!['\w]|\??['"]?:)/

/**
 * `object` where Python has a type: after `=`, `:`, `[`, `,` or `|`, and in
 * quotes after all but `=`. A docstring has the word as prose, and
 * `alias="object"` has it as the name of a property. `PydanticUnknown` and
 * `TypedDictUnknown` write it.
 */
const PYTHON_OBJECT = /(?<=[=:[,|] ?|[:[,|] ?")object(?="?(?:$|[\],| ]))/

/** `any` as a Go type, and not in the tag of a field. `GoJsonUnknown` writes it, and the empty object as `map[string]any`. */
const GO_ANY = /(?<!["\w.])any(?!["\w])/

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
  'gen-typescript': { check: 'deno', fallbacks: [UNKNOWN] },
  // `ZodUnknown`, and the empty `ZodIntersection`.
  'gen-zod': { check: 'deno', imports: { zod: 'npm:zod@4.6.7' }, fallbacks: [/z\.unknown\(\)/] },
  // `ValibotUnknown`.
  'gen-valibot': { check: 'deno', imports: { valibot: 'npm:valibot@1.5.0' }, fallbacks: [/v\.unknown\(\)/] },
  'gen-arktype': { check: 'deno', imports: { arktype: 'npm:arktype@2.2.3' }, fallbacks: [UNKNOWN] },
  // `EffectUnknown`.
  'gen-effect-schema': { check: 'deno', imports: { effect: 'npm:effect@4.1.4' }, fallbacks: [/Schema\.Unknown\b/] },
  'gen-pydantic': {
    settings: python,
    check: 'python',
    baseFiles: 'gen-pydantic/base-files',
    fallbacks: [PYTHON_OBJECT]
  },
  'gen-typeddict': { settings: python, check: 'python', fallbacks: [PYTHON_OBJECT] },
  'gen-httpx-pydantic': { settings: python },
  // `GoJsonUnion` writes `json.RawMessage` for each union.
  'gen-go-json': { check: 'go', fallbacks: [GO_ANY, /json\.RawMessage/] },
  // `KotlinUnknown` writes `Any?`, `KotlinObject` writes `Map<String, Any?>` for an object with no property, and `KotlinUnion` writes `JsonNode` for a union that is no sealed interface.
  'gen-kotlin-jackson': { settings: kotlin, check: 'kotlin', fallbacks: [/\bAny\?/, /\bJsonNode\b/] },
  'gen-kotlin-spring': { settings: kotlin }
}

/** How many documents each checker compiles for one generator. `kotlinc` takes about 20 seconds for a document. */
export const compileLimits: Record<Checker, number> = { deno: 20, python: 20, go: 20, kotlin: 8 }

/** A run with more files than this is not compiled: one such document takes minutes. */
export const MAX_COMPILED_FILES = 400

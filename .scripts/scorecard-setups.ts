/**
 * What each stock generator needs for a first run, beyond the generators it
 * inserts, and how the scorecard checks its output.
 *
 * The generators a generator inserts are not here: the scorecard reads them
 * from the imports of the generator's `deno.json`.
 */
import type { Fallbacks } from './scorecard-coverage.ts'

/** The tool that compiles the output of a generator. */
export type Checker = 'deno' | 'python' | 'go' | 'kotlin' | 'java'
export type Checker = 'deno' | 'python' | 'go' | 'kotlin' | 'ruby'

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
   * schema with no type, and for a form it has no code for. The coverage
   * stage counts them in the output. Each model generator must have them: a
   * model generator with none would show every component as rendered. The
   * list has each top type of the language and of the library, and not only
   * the one the generator writes today, so another spelling is still a
   * fallback.
   */
  fallbacks?: Fallbacks
  /**
   * `false`: the generator writes a file only when another generator inserts
   * it, so the coverage stage has no subject for it.
   */
  standalone?: false
}

const SINGLE_QUOTED = /'(?:[^'\\\n]|\\.)*'/
const DOUBLE_QUOTED = /"(?:[^"\\\n]|\\.)*"/

/** A Python docstring, over any number of lines. */
const DOCSTRING = /"""[\s\S]*?"""/

/** The values of a Python `Literal[…]`. */
const LITERAL = /Literal\[(?:"(?:[^"\\\n]|\\.)*"|[^\]"\n])*\]/

/** A string holds a value in most output. A docstring goes first: it is three strings to the other two. */
const STRINGS = [DOCSTRING, SINGLE_QUOTED, DOUBLE_QUOTED]

/**
 * `unknown` or `any` as a TypeScript type, and not as the name of a property
 * (before a colon) or a part of a name. `TsUnknown`, `getCustomScalar` and
 * the empty `TsIntersection` write `unknown`, and `ArktypeUnknown`.
 */
const TS_TOP = /(?<!['\w.])(?:unknown|any)(?!['\w]|\??['"]?:)/

/**
 * `object` or `Any` where Python has a type: after `=`, `:`, `[`, `,` or
 * `|`. `PydanticUnknown` writes `object`.
 */
const PYTHON_TOP = /(?<=[=:[,|] ?)(?:object|Any)(?=$|[\],|)} \n])/m

/**
 * The same in the output of `gen-typeddict`, which also writes a type in
 * quotes: `{"class": "object"}`. `TypedDictUnknown` writes `object`.
 */
const PYTHON_TOP_QUOTED = /(?<=[=:[,|] ?"?)(?:object|Any)(?="?(?:$|[\],|)} \n]))/m

/** `any` as a Go type. `GoJsonUnknown` writes it, and the empty object as `map[string]any`. */
const GO_ANY = /(?<![\w.])any(?!\w)/

/**
 * `Object` as a YARD type. Ruby code has no place for a type, so each type
 * of the output is in a YARD comment. The coverage stage does not count a
 * line of comments, so it finds no fallback type in Ruby output.
 */
const RUBY_TOP = /(?<![\w:.])Object(?!\w)/

/** Python reads a dot in a file name as a package, so the suffix is off. */
const python = { generatedSuffix: '' }

/** A public Java type is in the file of its name, so the suffix is off. */
const java = { generatedSuffix: '' }

/** The Kotlin generators need the package of the classes they write. */
const kotlin = {
  enrichments: {
    '@skmtc/gen-kotlin-jackson': { _generator: { basePackage: 'com.example.models' } },
    '@skmtc/gen-kotlin-spring': { _generator: { basePackage: 'com.example.api' } }
  }
}

/** By the folder of the generator. A generator with no entry needs nothing, and has no checker. */
export const setups: Record<string, Setup> = {
  'gen-typescript': { check: 'deno', fallbacks: { types: [TS_TOP], values: STRINGS } },
  // `ZodUnknown`, and the empty `ZodIntersection`.
  'gen-zod': {
    check: 'deno',
    imports: { zod: 'npm:zod@4.6.7' },
    fallbacks: { types: [/z\.(?:unknown|any)\(\)/], values: STRINGS }
  },
  // `ValibotUnknown`.
  'gen-valibot': {
    check: 'deno',
    imports: { valibot: 'npm:valibot@1.5.0' },
    fallbacks: { types: [/v\.(?:unknown|any)\(\)/], values: STRINGS }
  },
  // arktype has its types in double quotes, and the value of an enum in single quotes inside them.
  'gen-arktype': {
    check: 'deno',
    imports: { arktype: 'npm:arktype@2.2.3' },
    fallbacks: { types: [TS_TOP], values: [SINGLE_QUOTED] }
  },
  // `EffectUnknown`.
  'gen-effect-schema': {
    check: 'deno',
    imports: { effect: 'npm:effect@4.1.4' },
    fallbacks: { types: [/Schema\.(?:Unknown|Any)\b/], values: STRINGS }
  },
  'gen-pydantic': {
    settings: python,
    check: 'python',
    baseFiles: 'gen-pydantic/base-files',
    fallbacks: { types: [PYTHON_TOP], values: STRINGS }
  },
  'gen-typeddict': {
    settings: python,
    check: 'python',
    fallbacks: { types: [PYTHON_TOP_QUOTED], values: [DOCSTRING, LITERAL] }
  },
  'gen-httpx-pydantic': { settings: python },
  // `GoJsonUnion` writes `json.RawMessage` for each union.
  'gen-go-json': {
    check: 'go',
    fallbacks: { types: [GO_ANY, /\binterface\{\}/, /json\.RawMessage/], values: STRINGS }
  },
  // `KotlinUnknown` writes `Any?`, `KotlinObject` writes `Map<String, Any?>` for an object with no property, and `KotlinUnion` writes `JsonNode` for a union that is no sealed interface.
  'gen-kotlin-jackson': {
    settings: kotlin,
    check: 'kotlin',
    fallbacks: { types: [/\bAny\b/, /\bJson(?:Node|Element)\b/], values: STRINGS }
  },
  // `RubyDataUnknown` writes `Object`, and `RubyDataMap` writes `Hash{String => Object}` for an object with no property.
  'gen-ruby-data': {
    check: 'ruby',
    baseFiles: 'gen-ruby-data/base-files',
    fallbacks: { types: [RUBY_TOP], values: STRINGS }
  },
  'gen-ruby-faraday': { check: 'ruby', baseFiles: 'gen-ruby-faraday/base-files' },
  'gen-kotlin-spring': { settings: kotlin },
  // `JacksonUnknown` writes `Object`, `JacksonObject` writes `Map<String, Object>` for an object with no property, and `JacksonUnion` writes `JsonNode` for a union that is no sealed interface.
  'gen-java-jackson': {
    settings: java,
    check: 'java',
    fallbacks: { types: [/\bObject\b/, /\bJsonNode\b/], values: STRINGS }
  },
  'gen-java-http': { settings: java, check: 'java', baseFiles: 'gen-java-http/base-files' },
  // A type is written by the generator that writes the document that links to it.
  'gen-md-types': { standalone: false }
}

/** How many documents each checker compiles for one generator. `kotlinc` takes about 20 seconds for a document. */
export const compileLimits: Record<Checker, number> = { deno: 20, python: 20, go: 20, kotlin: 8, java: 20 }
export const compileLimits: Record<Checker, number> = { deno: 20, python: 20, go: 20, kotlin: 8, ruby: 20 }

/** A run with more files than this is not compiled: one such document takes minutes. */
export const MAX_COMPILED_FILES = 400

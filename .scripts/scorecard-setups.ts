/**
 * What each stock generator needs for a first run, beyond the generators it
 * inserts, and how the scorecard checks its output.
 *
 * The generators a generator inserts are not here: the scorecard reads them
 * from the imports of the generator's `deno.json`.
 */
import type { Fallbacks } from './scorecard-coverage.ts'

/** The tool that compiles the output of a generator. */
export type Checker = 'deno' | 'python' | 'go' | 'kotlin' | 'java' | 'rust' | 'blood' | 'csharp' | 'erlang' | 'php' | 'swift' | 'scala' | 'ruby'

export type Setup = {
  /** `settings` of `skmtc.config.json` that a run fails without. */
  settings?: Record<string, unknown>
  /** No checker: the scorecard only runs the generator. */
  check?: Checker
  /** What the output imports, for `deno check`: the module and its npm specifier. */
  imports?: Record<string, string>
  /** Folders of hand-written files that the output needs, from the root of the repository. They go beside the output. */
  baseFiles?: string | string[]
  /** What the output needs beside serde, for `cargo check`: lines of `[dependencies]` in `Cargo.toml`. */
  crates?: string[]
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

/** `object` or `dynamic` as a C# type, and not a part of a name. */
const CSHARP_TOP = /(?<![\w.@])(?:object|dynamic)(?!\w)/

/** The types of System.Text.Json that hold any JSON. `CsStjUnknown` and `CsStjUnion` write `JsonElement`. */
const CSHARP_JSON = /\bJson(?:Element|Node|Document)\b/

/**
 * `json:decode_value()` as the type of a schema. Each `from_json/1` takes
 * a value of that type (`Json :: json:decode_value()`), which is no
 * fallback, so the parameter of a spec does not count.
 */
const ERLANG_JSON_VALUE = /(?<!\w :: )json:decode_value\(\)/

/**
 * `mixed` as a PHP type. `PhpDtoUnknown` writes it. Not the parameter of an
 * arrow function (`fn (mixed $item)`): each read of a list has one.
 */
const PHP_MIXED = /(?<![\w$\\]|fn \()mixed(?!\w)/
/**
 * `Object` as a YARD type. Ruby code has no place for a type, so each type
 * of the output is in a YARD comment. The coverage stage does not count a
 * line of comments, so it finds no fallback type in Ruby output.
 */
const RUBY_TOP = /(?<![\w:.])Object(?!\w)/

/** `Json`, `JsonObject` or `Any` as a Scala type, and not a call on the object `Json` (`Json.obj`) or a part of a name (`asJson`). */
const SCALA_JSON = /(?<![\w.])(?:Json|JsonObject|Any)(?![\w.(])/

/** Python reads a dot in a file name as a package, so the suffix is off. */
const python = { generatedSuffix: '' }

/** A public Java type is in the file of its name, so the suffix is off. */
const java = { generatedSuffix: '' }

/** The file of an Erlang module has the name of the module, and a module name has no dot, so the suffix is off. */
const erlang = { generatedSuffix: '' }

/** The Kotlin generators need the package of the classes they write. */
const kotlin = {
  enrichments: {
    '@skmtc/gen-kotlin-jackson': { _generator: { basePackage: 'com.example.models' } },
    '@skmtc/gen-kotlin-spring': { _generator: { basePackage: 'com.example.api' } }
  }
}

/**
 * The namespace of the C# output is the name of the folder it is written to.
 * The hand-written files of `gen-csharp-http/base-files` are in the namespace
 * `Api`, so the output goes to a folder of that name.
 */
const csharp = { basePath: './Api' }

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
  // `RsSerdeUnknown` writes `serde_json::Value`, and the empty object as `HashMap<String, serde_json::Value>`.
  // `RsSerdeUnionDecode` calls `serde_json::Value::deserialize`: a path into the type is no fallback.
  // Only a double quote starts a Rust string: a single quote starts a lifetime (`'de`).
  'gen-rust-serde': {
    check: 'rust',
    fallbacks: { types: [/\bserde_json::Value\b(?!::)/], values: [DOUBLE_QUOTED] }
  },
  'gen-rust-reqwest': {
    check: 'rust',
    baseFiles: 'gen-rust-reqwest/base-files',
    crates: ['reqwest = { version = "0.12", default-features = false }']
  },
  // `BloodJsonUnknown` writes `std.json.Value`.
  'gen-blood-json': {
    check: 'blood',
    fallbacks: { types: [/\bstd\.json\.Value\b/], values: [DOUBLE_QUOTED] }
  },
  'gen-blood-http': { check: 'blood' },
  // `GoJsonUnion` writes `json.RawMessage` for each union.
  'gen-go-json': {
    check: 'go',
    fallbacks: { types: [GO_ANY, /\binterface\{\}/, /json\.RawMessage/], values: STRINGS }
  },
  // `ErlangJsonDecodeValue`, and the top types of Erlang.
  'gen-erlang-json': {
    settings: erlang,
    check: 'erlang',
    fallbacks: { types: [ERLANG_JSON_VALUE, /\b(?:term|any|map)\(\)/], values: STRINGS }
  },
  'gen-erlang-httpc': { settings: erlang, check: 'erlang', baseFiles: 'gen-erlang-httpc/base-files' },
  // `PhpDtoUnknown` writes `mixed`, and `PhpDtoUnion` writes it for a union with no native form.
  'gen-php-dto': { check: 'php', fallbacks: { types: [PHP_MIXED], values: STRINGS } },
  'gen-php-guzzle': { check: 'php', baseFiles: 'gen-php-guzzle/base-files' },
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
  'gen-md-types': { standalone: false },
  // A first run needs no settings. No checker, as for the other TypeScript generators of operations: the output
  // imports hand-written files in folders (`sdk/lib/`), and a checker copies base files to one folder only.
  'gen-sdk': {},
  // It inserts from gen-sdk, which the imports of its `deno.json` name, so it runs alone. A run of the scorecard has
  // no config, so the run stage also counts each document whose names clash without the enrichment defaults that a
  // host writes. No checker, as for gen-sdk.
  'gen-cli': {},
  // `CsStjUnknown` and `CsStjUnion` write `JsonElement`, and a record has it for the keys with no property. A C# text is in double quotes only.
  'gen-csharp-stj': {
    settings: csharp,
    check: 'csharp',
    fallbacks: { types: [CSHARP_TOP, CSHARP_JSON], values: [DOUBLE_QUOTED] }
  },
  'gen-csharp-http': { settings: csharp, check: 'csharp', baseFiles: 'gen-csharp-http/base-files' },
  // `SwiftCodableUnknown` and `SwiftCodableUnion` write `JSONValue`, and an object with no property is `[String: JSONValue]`.
  'gen-swift-codable': {
    check: 'swift',
    baseFiles: 'gen-swift-codable/base-files',
    fallbacks: { types: [/\bJSONValue\b/], values: STRINGS }
  },
  'gen-swift-urlsession': {
    check: 'swift',
    baseFiles: ['gen-swift-codable/base-files', 'gen-swift-urlsession/base-files']
  },
  // `ScalaCirceUnknown` and `ScalaCirceUnion` write `Json`, and the empty object is `JsonObject`.
  'gen-scala-circe': {
    check: 'scala',
    fallbacks: { types: [SCALA_JSON], values: STRINGS }
  },
  'gen-scala-sttp': { check: 'scala', baseFiles: 'gen-scala-sttp/base-files' }
}

/** How many documents each checker compiles for one generator. `kotlinc` and `scala-cli` each take about 20 seconds for a document. */
export const compileLimits: Record<Checker, number> = { deno: 20, python: 20, go: 20, kotlin: 8, java: 20, rust: 20, blood: 20, csharp: 20, erlang: 20, php: 20, swift: 20, scala: 20, ruby: 20 }

/** A run with more files than this is not compiled: one such document takes minutes. */
export const MAX_COMPILED_FILES = 400

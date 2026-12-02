// '@/' is the project's basePath: the folder of the Rust module that holds
// the SDK. It has four parts:
//
// - `client.rs`: the client, the error and the request. It is written by
//   hand (`base-files/client.rs` in this package is a copy to start from).
// - `operations.rs`: one method of the client for each operation.
// - `types/`: the models, which `@skmtc/gen-rust-serde` writes.
// - `mod.rs`: the line for each of the three, which Rust needs to compile
//   them.

/** The `mod.rs` of the SDK: the module that the hand-written client is in. */
export const ROOT_MODULE_PATH = '@/mod.rs'

/** The hand-written file of the client. */
export const CLIENT_PATH = '@/client.rs'

/**
 * The module of the hand-written client. A generated file reads it by this
 * one name and writes `client::Client`, so no model of the document can
 * have the name of something that the file reads from the client.
 */
export const CLIENT_MODULE = 'client'

/** The type that gets a method for each operation. */
export const CLIENT_TYPE = 'client::Client'

/** The result of each method: `client::Result<T>` is `Result<T, client::Error>`. */
export const RESULT_TYPE = 'client::Result'

/** The names that the folder makes public from the hand-written client. */
export const CLIENT_NAMES: string[] = ['Client', 'Error']

/** The file that has the methods. */
export const OPERATIONS_PATH = '@/operations.rs'

/** The name that the engine keeps the block of methods under. Rust code does not read it. */
export const OPERATIONS_NAME = 'ClientMethods'

/** The parameter that holds the request body. */
export const BODY_PARAMETER = 'body'

/** The names that a parameter of the document cannot have. */
export const RESERVED_PARAMETERS: readonly string[] = ['self', BODY_PARAMETER]

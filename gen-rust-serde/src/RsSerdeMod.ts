import { RsSerdeModBase, RsSerdeRootModBase } from './base.ts'

/**
 * The `mod.rs` of the `types` folder. Rust compiles a file only when
 * another file declares it as a module, so this file declares the module
 * of each model and makes its name public:
 *
 * ```rust
 * pub mod order;
 *
 * pub use order::Order;
 * ```
 *
 * The name of the file is fixed: Rust reads the modules of a folder from
 * its `mod.rs` and from no other file.
 */
export class RsSerdeMod extends RsSerdeModBase {}

/**
 * The `mod.rs` at the root of the generated files. It declares the `types`
 * folder: `pub mod types;`. The project declares this file itself, with one
 * `mod` line.
 */
export class RsSerdeRootMod extends RsSerdeRootModBase {}

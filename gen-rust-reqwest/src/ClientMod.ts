import type { ToParamsExportPathArgs } from '@skmtc/core/toParamsProjectionBase'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'
import { ClientMethodsBase, ROOT_MODULE_PATH } from './base.ts'

/**
 * The `mod.rs` of the SDK. Rust compiles a file only when another file
 * declares it as a module, so this file declares the hand-written client
 * and the file of the methods:
 *
 * ```rust
 * pub mod client;
 * pub mod operations;
 *
 * pub use client::{Client, Error};
 * ```
 *
 * The name of the file is fixed: Rust reads the modules of a folder from
 * its `mod.rs` and from no other file.
 */
export class ClientMod extends ClientMethodsBase {
  static override toExportPath = ({ toWorkspacePath }: ToParamsExportPathArgs): WorkspacePath =>
    toWorkspacePath(ROOT_MODULE_PATH, { suffix: false })
}

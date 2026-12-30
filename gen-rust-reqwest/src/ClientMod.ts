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
  // It is used for its path only. A name of its own keeps it apart from the
  // definition of the methods, which is in the same Rust module.
  static override toIdentifierName = (): string => 'ClientMod'

  static override toExportPath = ({ toWorkspacePath }: ToParamsExportPathArgs): WorkspacePath =>
    toWorkspacePath(ROOT_MODULE_PATH, { suffix: false })
}

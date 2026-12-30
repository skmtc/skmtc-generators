import type { ToModelExportPathArgs } from '@skmtc/core/modelTypes'
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'
import { RsSerdeBase } from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'

type ExportPathArgs = ToModelExportPathArgs<EnrichmentSchema>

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
export class RsSerdeMod extends RsSerdeBase {
  static override toExportPath = ({ toWorkspacePath }: ExportPathArgs): WorkspacePath =>
    toWorkspacePath('@/types/mod.rs', { suffix: false })
}

/**
 * The `mod.rs` at the root of the generated files. It declares the `types`
 * folder: `pub mod types;`. The project declares this file itself, with one
 * `mod` line.
 */
export class RsSerdeRootMod extends RsSerdeBase {
  static override toExportPath = ({ toWorkspacePath }: ExportPathArgs): WorkspacePath =>
    toWorkspacePath('@/mod.rs', { suffix: false })
}

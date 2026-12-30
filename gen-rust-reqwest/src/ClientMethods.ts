import type { IndexConstructorArgs } from '@skmtc/core/toIndexBase'
import { RsAttribute } from '@skmtc/lang-rust/RsAttribute'
import { RsBlock } from '@skmtc/lang-rust/RsBlock'
import {
  CLIENT_MODULE,
  CLIENT_NAMES,
  CLIENT_PATH,
  ClientMethodsBase,
  ROOT_MODULE_PATH,
} from './base.ts'
import { ClientMod } from './ClientMod.ts'

/**
 * The methods of the client: one `impl` block that gets an async method
 * for each operation of the document.
 *
 * ```rust
 * #[allow(clippy::too_many_arguments)]
 * impl client::Client {
 *     pub async fn get_pets(&self, limit: Option<i64>) -> client::Result<Vec<Pet>> { … }
 *
 *     pub async fn create_pets(&self, body: NewPet) -> client::Result<Pet> { … }
 * }
 * ```
 *
 * It is the Index of the generator: the entry inserts the method of each
 * operation into it.
 */
export class ClientMethods extends ClientMethodsBase {
  // The attributes above the block: Rust's definition reads them here. A
  // method has one argument for each parameter of its operation, and
  // `cargo clippy` warns about a function with more than seven.
  attributes: RsAttribute[]
  methods: RsBlock

  constructor(args: IndexConstructorArgs) {
    super(args)

    this.attributes = [
      new RsAttribute({ name: 'allow', arguments: ['clippy::too_many_arguments'] }),
    ]

    // The block reads `definitions` when it renders: the methods arrive
    // after this constructor.
    this.methods = new RsBlock(this.definitions, { separator: '\n\n' })

    this.register({ imports: { [ROOT_MODULE_PATH]: [CLIENT_MODULE] } })

    // Rust compiles a file only when another file declares it. The
    // `mod.rs` of the SDK declares the hand-written file, with the client
    // and the error made public, and the file of this block.
    const root = this.context.toParamsContentSettings({ projection: ClientMod })

    this.registerInto(root.exportPath, {
      modules: [
        { path: CLIENT_PATH, names: CLIENT_NAMES },
        { path: this.settings.exportPath, names: [] },
      ],
    })
  }

  override toString(): string {
    return `${this.methods}`
  }
}

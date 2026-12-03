import type { OasOperationIndexConstructorArgs } from '@skmtc/core/toOasOperationIndexBase'
import { RsAttribute } from '@skmtc/lang-rust/RsAttribute'
import { RsBlock } from '@skmtc/lang-rust/RsBlock'
import {
  CLIENT_MODULE,
  CLIENT_NAMES,
  CLIENT_PATH,
  ClientMethodsBase,
  ROOT_MODULE_PATH,
} from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'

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
 * It is the Index of the generator: `ClientMethod` adds each method to
 * `definitions` as the engine builds it.
 */
export class ClientMethods extends ClientMethodsBase {
  // The attributes above the block: Rust's definition reads them here. A
  // method has one argument for each parameter of its operation, and
  // `cargo clippy` warns about a function with more than seven.
  attributes: RsAttribute[]
  methods: RsBlock

  constructor(args: OasOperationIndexConstructorArgs<EnrichmentSchema>) {
    super(args)

    this.attributes = [
      new RsAttribute({ name: 'allow', arguments: ['clippy::too_many_arguments'] }),
    ]

    // The block reads `definitions` when it renders: the methods arrive
    // after this constructor.
    this.methods = new RsBlock(this.definitions, { separator: '\n\n' })

    this.register({ imports: { [ROOT_MODULE_PATH]: [CLIENT_MODULE] } })

    // The hand-written file is a module of the folder too, and the folder
    // makes the client and the error public.
    this.registerInto(ROOT_MODULE_PATH, {
      modules: [{ path: CLIENT_PATH, names: CLIENT_NAMES }],
    })
  }

  override toString(): string {
    return `${this.methods}`
  }
}

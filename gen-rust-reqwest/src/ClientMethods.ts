import type { OasOperationIndexConstructorArgs } from '@skmtc/core/toOasOperationIndexBase'
import { RsBlock } from '@skmtc/lang-rust/RsBlock'
import { toRsOasOperationIndexBase } from '@skmtc/lang-rust/toRsOasOperationIndexBase'
import denoJson from '../deno.json' with { type: 'json' }
import {
  CLIENT_MODULE,
  CLIENT_NAMES,
  CLIENT_PATH,
  CLIENT_TYPE,
  OPERATIONS_NAME,
  OPERATIONS_PATH,
  ROOT_MODULE_PATH,
} from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'

const ClientMethodsBase = toRsOasOperationIndexBase<EnrichmentSchema>({
  id: denoJson.name,
  toIdentifierName: () => OPERATIONS_NAME,
  // The methods of the client, which the hand-written file declares.
  toIdentifierType: () => ({ type: 'impl', typeName: CLIENT_TYPE }),
  // One file for every operation.
  toExportPath: () => OPERATIONS_PATH,
})

/**
 * The methods of the client: one `impl` block that gets an async method
 * for each operation of the document.
 *
 * ```rust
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
  methods: RsBlock

  constructor(args: OasOperationIndexConstructorArgs<EnrichmentSchema>) {
    super(args)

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

// Core has no path of its own for `OasOperationIndexConstructorArgs`.
import type { OasOperationIndexConstructorArgs } from '@skmtc/core'
import { RsAttribute } from '@skmtc/lang-rust/RsAttribute'
import { RsImpl } from '@skmtc/lang-rust/RsImpl'
import { RsField, RsStruct } from '@skmtc/lang-rust/RsStruct'
import { toModuleFilePath } from '@skmtc/lang-rust/toModuleName'
import { toRsOasOperationIndexBase } from '@skmtc/lang-rust/toRsOasOperationIndexBase'
import denoJson from '../deno.json' with { type: 'json' }
import {
  CLIENT_NAME,
  CLIENT_PATH,
  ERROR_NAME,
  toServiceName,
  toServicePath,
  toTag,
} from './base.ts'
import type { EnrichmentSchema } from './enrichments.ts'

const ServiceBase = toRsOasOperationIndexBase<EnrichmentSchema>({
  id: denoJson.name,
  toIdentifierName: ({ operation }) => toServiceName(operation),
  toIdentifierType: () => ({ type: 'struct' }),
  toExportPath: ({ operation }) => toServicePath(operation),
})

/**
 * The service of one tag: a struct that holds the client, with one method
 * for each of its operations.
 *
 * ```rust
 * /// Everything about your pets.
 * #[derive(Debug, Clone)]
 * pub struct PetsApi {
 *     client: ApiClient,
 * }
 *
 * impl PetsApi {
 *     pub fn new(client: ApiClient) -> Self { … }
 * }
 *
 * impl PetsApi {
 *     pub async fn get_api_pets(&self, …) -> Result<Vec<Pet>, ApiError> { … }
 * }
 * ```
 *
 * The first block is the same for each service. The second block has the
 * methods of the document.
 */
export class Service extends ServiceBase {
  // The comment and the attributes above the declaration: Rust's
  // definition reads them here.
  description: string | undefined
  attributes: RsAttribute[]
  struct: RsStruct
  constructors: RsImpl
  methods: RsImpl

  constructor(args: OasOperationIndexConstructorArgs<EnrichmentSchema>) {
    super(args)

    const { context, operation } = args
    const name = this.settings.identifier.name

    const document = context.document.type === 'oas'
      ? context.document.value
      : undefined

    this.description = document?.tags?.find((tag) =>
      tag.name === toTag(operation)
    )?.description

    this.attributes = [
      new RsAttribute({ name: 'derive', arguments: ['Debug', 'Clone'] }),
    ]

    this.struct = new RsStruct([
      new RsField({ name: 'client', type: CLIENT_NAME, exported: false }),
    ])

    this.constructors = new RsImpl({ name, items: [new ServiceConstructor()] })

    // The block reads `definitions` when it renders: the methods arrive
    // after this constructor.
    this.methods = new RsImpl({ name, items: this.definitions })

    this.register({ imports: { [CLIENT_PATH]: [CLIENT_NAME] } })

    // The hand-written file is a module of the folder too, and the folder
    // makes the client and the error public.
    this.registerInto(toModuleFilePath(this.settings.exportPath), {
      modules: [{ path: CLIENT_PATH, names: [CLIENT_NAME, ERROR_NAME] }],
    })
  }

  override toString(): string {
    return `${this.struct}

${this.constructors}

${this.methods}`
  }
}

/** The function that makes a service from a client. */
class ServiceConstructor {
  toString(): string {
    return `/// The service, which sends its requests with \`client\`.
pub fn new(client: ${CLIENT_NAME}) -> Self {
    Self { client }
}`
  }
}

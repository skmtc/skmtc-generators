import { RubyNil } from '@skmtc/lang-ruby/RubyExpression'
import { RubyKeywordParameter } from '@skmtc/lang-ruby/RubyMethod'
import { RubyYardParam } from '@skmtc/lang-ruby/RubyYard'
import type { OperationParameters } from './OperationParameters.ts'
import type { RequestBody } from './Request.ts'

type MethodSignatureArgs = {
  parameters: OperationParameters
  body: RequestBody | undefined
}

/**
 * The parameters of a method, in the order of its signature: each one is
 * a keyword, and those that the caller must give come first.
 *
 * ```ruby
 * def update_api_pets_pet_id(pet_id:, body:, dry_run: nil)
 * ```
 *
 * The signature and the YARD tags of the comment read the same order
 * here.
 */
export class MethodSignature {
  parameters: RubyKeywordParameter[]
  tags: RubyYardParam[]

  constructor({ parameters, body }: MethodSignatureArgs) {
    const all = [
      ...parameters.path,
      body,
      ...parameters.query,
      ...parameters.header,
    ].filter((parameter) => parameter !== undefined)

    const required = all.filter((parameter) => parameter.required)
    const optional = all.filter((parameter) => !parameter.required)

    this.parameters = [
      ...required.map(({ name }) => new RubyKeywordParameter({ name })),
      ...optional.map(({ name }) =>
        new RubyKeywordParameter({ name, defaultValue: new RubyNil() })
      ),
    ]

    this.tags = [...required, ...optional].map((parameter) =>
      new RubyYardParam({
        name: parameter.name,
        type: parameter,
        description: parameter.description.valueOr(''),
      })
    )
  }
}

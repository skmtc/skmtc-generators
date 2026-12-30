import { nothing, Present } from '@skmtc/core/Nothing'
import type { ParamsProjectionConstructorArgs } from '@skmtc/core/toParamsProjectionBase'
import { KtParameterList } from '@skmtc/lang-kotlin'
import { ApiErrorBase, type PackageParams } from './base.ts'

/**
 * The generated error channel (spec 29, Milestone G): consumers throw
 * Spring's own `ResponseStatusException` from their service classes
 * (`throw ResponseStatusException(HttpStatus.NOT_FOUND, "No such user")`)
 * and this generated `@RestControllerAdvice` renders it as a small
 * `ApiError` body. In the Jackson stack the DTO needs no serialization
 * annotation — Jackson binds a plain data class natively; the advice
 * exists to keep the error shape STABLE and documented rather than
 * whatever Spring Boot's default error rendering emits. Complete output,
 * no stubs; schema-declared error DTOs are the named follow-up (this
 * schema generation's fixtures declare none).
 */
export class ApiErrorValue extends ApiErrorBase {
  description = new Present('The wire shape every handled error renders to.')
  parameterList: KtParameterList

  constructor(args: ParamsProjectionConstructorArgs<PackageParams>) {
    super(args)

    this.parameterList = new KtParameterList([
      { name: 'status', type: 'Int', defaultValue: nothing, visibility: nothing },
      {
        name: 'message',
        type: 'String',
        nullable: true,
        defaultValue: new Present('null'),
        visibility: nothing
      }
    ])
  }

  override toString(): string {
    return `${this.parameterList}`
  }
}

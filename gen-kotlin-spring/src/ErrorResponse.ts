import type { GenerateContextType } from '@skmtc/core/generate'
import { KtSnippet } from '@skmtc/lang-kotlin'

type ErrorResponseArgs = {
  context: GenerateContextType
  /** The error class, by its name in the run: `ApiError`. */
  errorName: string
}

/** `ResponseEntity<ApiError>`: what the exception handler returns. */
export class ErrorResponseType extends KtSnippet {
  errorName: string

  constructor({ context, errorName }: ErrorResponseArgs) {
    super({ context })

    this.errorName = errorName
  }

  override toString(): string {
    return `ResponseEntity<${this.errorName}>`
  }
}

/** The response of the exception handler: the status of the exception, with the error class as its body. */
export class ErrorResponse extends KtSnippet {
  errorName: string

  constructor({ context, errorName }: ErrorResponseArgs) {
    super({ context })

    this.errorName = errorName
  }

  override toString(): string {
    return `ResponseEntity.status(exception.statusCode).body(${this.errorName}(exception.statusCode.value(), exception.reason))`
  }
}

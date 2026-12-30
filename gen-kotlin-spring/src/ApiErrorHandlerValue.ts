import { nothing, Present } from '@skmtc/core/Nothing'
import type { ParamsProjectionConstructorArgs } from '@skmtc/core/toParamsProjectionBase'
import { KtAnnotation, KtFunctionSignature } from '@skmtc/lang-kotlin'
import { ApiErrorHandlerBase, type PackageParams } from './base.ts'
import { WEB_BIND_ANNOTATION_PACKAGE } from './lib.ts'

/**
 * The `@RestControllerAdvice` that turns a `ResponseStatusException` —
 * what a service implementation throws — into an {@link ApiErrorValue}
 * body, so the error shape is documented and stable rather than whatever
 * Spring Boot's default error rendering emits.
 */
export class ApiErrorHandlerValue extends ApiErrorHandlerBase {
  annotations: KtAnnotation[]
  description = new Present(
    'Maps ResponseStatusException thrown by service implementations to ApiError bodies.'
  )
  handler: KtFunctionSignature

  constructor(args: ParamsProjectionConstructorArgs<PackageParams>) {
    super(args)

    const { context } = args
    const destinationPath = this.settings.exportPath

    this.annotations = [
      new KtAnnotation({
        context,
        destinationPath,
        name: 'RestControllerAdvice',
        target: nothing,
        packageName: new Present(WEB_BIND_ANNOTATION_PACKAGE)
      })
    ]

    this.handler = new KtFunctionSignature({
      name: 'handleResponseStatus',
      parameters: [{ name: 'exception', type: 'ResponseStatusException', defaultValue: nothing }],
      returnType: new Present('ResponseEntity<ApiError>'),
      description: nothing,
      annotations: [
        new KtAnnotation({
          context,
          destinationPath,
          name: 'ExceptionHandler',
          target: nothing,
          packageName: new Present(WEB_BIND_ANNOTATION_PACKAGE),
          args: ['ResponseStatusException::class']
        })
      ],
      body: new Present(
        'ResponseEntity.status(exception.statusCode).body(ApiError(exception.statusCode.value(), exception.reason))'
      )
    })

    // Argument/type symbols from OTHER packages than the annotations' own.
    this.register({
      imports: {
        'org.springframework.http': ['ResponseEntity'],
        'org.springframework.web.server': ['ResponseStatusException']
      }
    })
  }

  override toString(): string {
    // The value owns the braced body (head+value model).
    return ` {\n${this.handler}\n}`
  }
}

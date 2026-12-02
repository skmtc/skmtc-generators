import type { Stringable } from '@skmtc/core/Stringable'
import { ErrorCheck, ReturnStatement } from './RequestSteps.ts'

/**
 * The last step of a method whose response has a body: the request is
 * sent, and the JSON of the response is read into `result`.
 *
 * ```go
 * var result *Pet
 *
 * resp, err := s.client.Do(req, &result)
 * if err != nil {
 * 	return nil, resp, err
 * }
 *
 * return result, resp, nil
 * ```
 */
export class ResponseDecode {
  type: Stringable
  failure: ErrorCheck
  success: ReturnStatement

  constructor(type: Stringable) {
    this.type = type
    this.failure = new ErrorCheck(['nil', 'resp'])
    this.success = new ReturnStatement(['result', 'resp', 'nil'])
  }

  toString(): string {
    return `var result ${this.type}

resp, err := s.client.Do(req, &result)
${this.failure}

${this.success}`
  }
}

/**
 * The last step of a method whose response has no body: the request is
 * sent, and nothing is read.
 *
 * ```go
 * return s.client.Do(req, nil)
 * ```
 */
export class ResponseDiscard {
  toString(): string {
    return 'return s.client.Do(req, nil)'
  }
}

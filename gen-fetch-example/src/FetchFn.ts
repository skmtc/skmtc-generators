import { toStringLiteral } from '@skmtc/lang-typescript'
import { FetchBase } from './base.ts'

export class FetchFn extends FetchBase {
  override toString(): string {
    const { path, method } = this.operation
    const { subject, generator } = this.settings.enrichments
    const baseUrl = subject
      .map(({ baseUrl }) => baseUrl)
      .or(generator.map(({ baseUrl }) => baseUrl))
      .valueOr('')

    return `async () => {
  const res = await fetch(${toStringLiteral(`${baseUrl}${path}`)}, { method: '${method.toUpperCase()}' })

  return res.json()
}`
  }
}

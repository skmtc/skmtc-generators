import type { GenerateContextType } from '@skmtc/core/generate'
import type { Stringable } from '@skmtc/core/Stringable'
import { TsSnippet } from '@skmtc/lang-typescript'

/** Arguments for {@link ObjectEntry}. */
type ObjectEntryArgs<Value extends Stringable> = {
  context: GenerateContextType
  /** The key as it renders: `handleKey` gives it for a name from the document. */
  key: string
  value: Value
}

/** `account_id: args.account_id`: one property of an object literal. The object that holds it writes the braces. */
export class ObjectEntry<Value extends Stringable = Stringable> extends TsSnippet {
  key: string
  value: Value

  constructor({ context, key, value }: ObjectEntryArgs<Value>) {
    super({ context })

    this.key = key
    this.value = value
  }

  override toString(): string {
    return `${this.key}: ${this.value}`
  }
}

import { SnippetBase } from '@skmtc/core/SnippetBase'
import type { GenerateContextType } from '@skmtc/core/generate'

type ZodConstraintArgs = {
  context: GenerateContextType;
  name: string;
  /** A number, or code such as a regex literal. */
  value: number | string;
};

export class ZodConstraint extends SnippetBase {
  name: string;
  value: number | string;
  constructor({ context, name, value }: ZodConstraintArgs) {
    super({ context });

    this.name = name;
    this.value = value;
  }

  override toString(): string {
    return `.${this.name}(${this.value})`;
  }
}

import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { GenerateContextType } from '@skmtc/core/generate'
import { TsSnippet } from "@skmtc/lang-typescript";
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

// Note: `OasVoid` is not part of the `OasSchema` union, so it can't flow
// through `SnippetBase.schema`. A void snippet inherits its ancestor /
// key-derived pointer — there's no schema-value location to capture.
type ConstructorArgs = {
  context: GenerateContextType;
  generatorKey: GeneratorKey;
  destinationPath: WorkspacePath;
};

export class ZodVoid extends TsSnippet {
  type = "void" as const;

  constructor({ context, generatorKey, destinationPath }: ConstructorArgs) {
    super({ context, generatorKey });

    this.register({ imports: { zod: ["z"] }, destinationPath });
  }

  override toString(): string {
    return `z.void()`;
  }
}

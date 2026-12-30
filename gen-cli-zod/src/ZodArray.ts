import { TsSnippet } from "@skmtc/lang-typescript";
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { OasArray } from '@skmtc/core/OasArray'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import type { GenerateContextType } from '@skmtc/core/generate'
import { toZodValue } from "./Zod.ts";
import { applyModifiers } from "./applyModifiers.ts";
import { isDeferred } from "./deferred.ts";
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ZodArrayArgs = {
  context: GenerateContextType;
  destinationPath: WorkspacePath;
  schema: OasArray;
  modifiers: Modifiers;
  generatorKey: GeneratorKey;
};

export class ZodArray extends TsSnippet {
  type = "array" as const;
  items: TypeSystemValue;
  modifiers: Modifiers;
  /** See `isDeferred`. */
  deferred: boolean;

  constructor(
    { context, generatorKey, destinationPath, modifiers, schema }:
      ZodArrayArgs,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() });

    this.modifiers = modifiers;

    this.items = toZodValue({
      destinationPath,
      schema: schema.items,
      required: true,
      context,
    });

    this.deferred = isDeferred(this.items);

    this.register({ imports: { zod: ["z"] }, destinationPath });
  }

  override toString(): string {
    return applyModifiers(`z.array(${this.items})`, this.modifiers);
  }
}

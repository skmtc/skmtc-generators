import { TsSnippet } from "@skmtc/lang-typescript";
import type { GenerateContextType, GeneratorKey, Modifiers, OasArray, TypeSystemValue } from '@skmtc/core'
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

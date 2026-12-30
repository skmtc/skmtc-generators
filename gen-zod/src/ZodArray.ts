import { TsSnippet } from "@skmtc/lang-typescript";
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { OasArray } from '@skmtc/core/OasArray'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { toZodValue } from "./Zod.ts";
import { applyModifiers, type ZodModifiers } from "./applyModifiers.ts";
import { isCyclic, isDeferred } from "./deferred.ts";
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ZodArrayArgs = {
  context: GenerateContextType;
  destinationPath: WorkspacePath;
  schema: OasArray;
  modifiers: ZodModifiers;
  generatorKey: GeneratorKey;
  /** See `ToZodValue`. */
  coerce?: boolean;
};

export class ZodArray extends TsSnippet {
  type = "array" as const;
  items: TypeSystemValue;
  modifiers: ZodModifiers;
  /** See `isDeferred`. */
  deferred: boolean;
  /** See `isCyclic`. */
  cyclic: boolean;
  /** See `ToZodValue`. */
  coerce: boolean;

  constructor(
    { context, generatorKey, destinationPath, modifiers, schema, coerce = false }:
      ZodArrayArgs,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() });

    this.modifiers = modifiers;
    this.coerce = coerce;

    this.items = toZodValue({
      destinationPath,
      schema: schema.items,
      required: true,
      context,
      coerce,
    });

    this.deferred = isDeferred(this.items);
    this.cyclic = isCyclic(this.items);

    this.register({ imports: { zod: ["z"] }, destinationPath });
  }

  override toString(): string {
    // One value arrives as itself and several as an array, so one is put in an array.
    const content = this.coerce
      ? `z.preprocess((value) => Array.isArray(value) ? value : [value], z.array(${this.items}))`
      : `z.array(${this.items})`;

    return applyModifiers(content, this.modifiers, this.cyclic);
  }
}

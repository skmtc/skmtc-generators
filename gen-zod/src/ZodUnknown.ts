import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import { TsSnippet } from "@skmtc/lang-typescript";
import { applyModifiers, type ZodModifiers } from "./applyModifiers.ts";

type ConstructorArgs = {
  context: GenerateContextType;
  destinationPath: string;
  generatorKey: GeneratorKey;
  /**
   * The originating schema node — for fine-grained attribution. Optional:
   * `ZodUnknown` is also built internally (e.g. a record's unknown value)
   * with no originating node, in which case the pointer is inherited.
   */
  schema?: OasSchema | OasRef<"schema">;
  /**
   * Zod 4 requires the key of a `z.unknown()` property to be present, so an
   * optional property needs `.optional()` like any other. Without modifiers
   * the value is required: a record's value, for example.
   */
  modifiers?: ZodModifiers;
};

export class ZodUnknown extends TsSnippet {
  type = "unknown" as const;
  modifiers: ZodModifiers;

  constructor(
    { context, destinationPath, generatorKey, schema, modifiers = { required: true } }:
      ConstructorArgs,
  ) {
    super({ context, generatorKey, stackTrail: schema?.stackTrail.clone() });

    this.modifiers = modifiers;

    this.register({ imports: { zod: ["z"] }, destinationPath });
  }

  override toString(): string {
    return applyModifiers(`z.unknown()`, this.modifiers);
  }
}

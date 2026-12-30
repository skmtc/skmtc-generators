import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import { List } from '@skmtc/core/List'
import type { Modifiers } from '@skmtc/core/Modifiers'
import type { Maybe } from '@skmtc/core/Nothing'
import type { OasNumber } from '@skmtc/core/OasNumber'
import type { GenerateContextType } from '@skmtc/core/generate'
import { TsSnippet } from '@skmtc/lang-typescript'
import { applyModifiers } from "./applyModifiers.ts";
import { ZodConstraint } from "./ZodConstraints.ts";
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ZodNumberArgs = {
  context: GenerateContextType;
  modifiers: Modifiers;
  schema: OasNumber;
  destinationPath: WorkspacePath;
  generatorKey: GeneratorKey;
};

export class ZodNumber extends TsSnippet {
  type = "number" as const;
  modifiers: Modifiers;
  enums: Maybe<number[] | (number | null)[]>;
  constraints: List<ZodConstraint>;
  constructor(
    { context, modifiers, schema, destinationPath, generatorKey }:
      ZodNumberArgs,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() });

    this.modifiers = modifiers;
    this.enums = schema.enums;
    const minimum = schema.minimum.map((value) =>
      new ZodConstraint({ context, name: schema.exclusiveMinimum ? "gt" : "gte", value })
    );
    const maximum = schema.maximum.map((value) =>
      new ZodConstraint({ context, name: schema.exclusiveMaximum ? "lt" : "lte", value })
    );
    const multipleOf = schema.multipleOf.map((value) =>
      new ZodConstraint({ context, name: "multipleOf", value })
    );

    this.constraints = new List([minimum, maximum, multipleOf], "");

    this.register({ imports: { zod: ["z"] }, destinationPath });
  }

  override toString(): string {
    const literals = this.enums.map((enums) =>
      enums.length === 1
        ? `z.literal(${enums[0]})`
        : `z.union([${enums.map((e) => `z.literal(${e})`).join(", ")}])`
    );

    return applyModifiers(literals.valueOr(`z.number()${this.constraints}`), this.modifiers);
  }
}

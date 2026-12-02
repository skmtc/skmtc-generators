import { TsSnippet, List } from '@skmtc/lang-typescript'
import { applyModifiers, type ZodModifiers } from "./applyModifiers.ts";
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { OasInteger } from '@skmtc/core/OasInteger'
import { ZodConstraint } from "./ZodConstraints.ts";

type ZodIntegerArgs = {
  context: GenerateContextType;
  schema: OasInteger;
  modifiers: ZodModifiers;
  destinationPath: string;
  generatorKey: GeneratorKey;
  /** See `ToZodValue`. */
  coerce?: boolean;
};

export class ZodInteger extends TsSnippet {
  type = "integer" as const;
  modifiers: ZodModifiers;
  format?: "int32" | "int64";
  enums?: number[] | (number | null)[];
  constraints: List<ZodConstraint[]>;
  /** See `ToZodValue`. */
  coerce: boolean;
  constructor(
    { context, schema, modifiers, destinationPath, generatorKey, coerce = false }:
      ZodIntegerArgs,
  ) {
    super({ context, generatorKey, stackTrail: schema.stackTrail.clone() });

    this.format = schema.format;
    this.enums = schema.enums;
    this.coerce = coerce;
    this.modifiers = modifiers;

    this.constraints = new List<ZodConstraint[]>([], {
      skipEmpty: true,
      separator: "",
    });

    if (schema.minimum !== undefined) {
      if (schema.exclusiveMinimum) {
        this.constraints.values.push(
          new ZodConstraint({ context, name: "gt", value: schema.minimum }),
        );
      } else {
        this.constraints.values.push(
          new ZodConstraint({ context, name: "gte", value: schema.minimum }),
        );
      }
    }

    if (schema.maximum !== undefined) {
      if (schema.exclusiveMaximum) {
        this.constraints.values.push(
          new ZodConstraint({ context, name: "lt", value: schema.maximum }),
        );
      } else {
        this.constraints.values.push(
          new ZodConstraint({ context, name: "lte", value: schema.maximum }),
        );
      }
    }

    if (schema.multipleOf !== undefined) {
      this.constraints.values.push(
        new ZodConstraint({
          context,
          name: "multipleOf",
          value: schema.multipleOf,
        }),
      );
    }

    this.register({ imports: { zod: ["z"] }, destinationPath });
  }

  override toString(): string {
    const { enums } = this;

    let content: string;

    if (enums && Array.isArray(enums)) {
      // An empty `enum: []` accepts nothing, and `z.union([])` does not
      // type-check.
      content = enums.length === 0
        ? "z.never()"
        : enums.length === 1
        ? `z.literal(${enums[0]})`
        : `z.union([${enums.map((e) => `z.literal(${e})`).join(", ")}])`;
      return applyModifiers(content, this.modifiers);
    } else {
      // `Number("")` is 0, so blank text is made absent before it is read.
      content = this.coerce
        ? `z.preprocess((value) => typeof value === "string" && value.trim() === "" ? undefined : value, z.coerce.number().int()${this.constraints})`
        : `z.number().int()${this.constraints}`;
      return applyModifiers(content, this.modifiers);
    }
  }
}

import type { ContentSettings } from '@skmtc/core/ContentSettings'
import type { GenerateContextType } from '@skmtc/core/generate'
import { Present } from '@skmtc/core/Nothing'
import type { RefParts } from '@skmtc/core/refFns'
import type { TypeSystemValue } from '@skmtc/core/TypeSystem'
import { createVariable } from '@skmtc/lang-typescript'
import { TsProjection } from '@skmtc/gen-typescript'
import { toZodValue } from "./Zod.ts";
import { ZodBase, type ZodOptions } from "./base.ts";
import { isDeferred } from "./deferred.ts";
import type { EnrichmentSchema } from "./enrichments.ts";
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ConstructorArgs = {
  context: GenerateContextType;
  destinationPath: WorkspacePath;
  ref: RefParts;
  settings: ContentSettings<EnrichmentSchema>;
  /** The options of the caller: the twin that reads text, or none for JSON. */
  options?: ZodOptions;
};

export class ZodProjection extends ZodBase {
  value: TypeSystemValue;
  /** Renders `z.lazy(() => …)`: the value holds a reference inside a cycle that no getter defers. */
  lazy: boolean;
  constructor(
    { context, ref, settings, destinationPath, options }: ConstructorArgs,
  ) {
    super({ context, ref, settings, options });

    const schema = context.resolveSchemaRefOnce(ref);

    // The caller asks for the twin that reads text (see `ZodOptions`). The
    // router passes `coerce` down, and a `$ref` on the way asks for the twin
    // of its own model.
    this.value = toZodValue({
      schema,
      required: true,
      destinationPath,
      context,
      coerce: this.options?.coerce ?? false,
    });

    // A reference inside a cycle is deferred by the nearest object property,
    // as a getter (see ZodObject). A union, array or record of the model's
    // own has no property on the way, so the whole model is deferred instead.
    // Its `export const` then refers to its own initializer, which TypeScript
    // cannot type by inference (TS7022 / TS7024): the annotation
    // `z.ZodType<T>` breaks the cycle, with T gen-typescript's type for the
    // model, imported into this file unless the two share it.
    this.lazy = isDeferred(this.value);

    if (this.lazy) {
      const type = context.insert({ projection: TsProjection, ref, variant: "main",
        destinationPath
});

      this.settings.identifier.typeName = new Present(
        `z.ZodType<${type.toName()}>`,
      );

      this.register({ imports: { zod: ["z"] } });
    }
  }

  static schemaToValueFn = (...args: Parameters<typeof toZodValue>) => {
    return toZodValue(...args);
  };

  static createIdentifier = createVariable;

  override toString() {
    return this.lazy ? `z.lazy(() => ${this.value})` : `${this.value}`;
  }
}

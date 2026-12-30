import { type Maybe, nothing, Present } from '@skmtc/core/Nothing'
import { SnippetBase } from '@skmtc/core/SnippetBase'
import { isEmpty } from '@skmtc/core/isEmpty'
import { handleKey, TsSnippet } from '@skmtc/lang-typescript'
import type { CustomValue } from '@skmtc/core/CustomValue'
import type { GenerateContextType } from '@skmtc/core/generate'
import type { GeneratorKey } from '@skmtc/core/GeneratorKeys'
import type { OasObject } from '@skmtc/core/OasObject'
import type { OasRef } from '@skmtc/core/OasRef'
import type { OasSchema } from '@skmtc/core/OasSchema'
import type {
  TypeSystemObjectProperties,
  TypeSystemRecord,
  TypeSystemValue
} from '@skmtc/core/TypeSystem'
import { toZodValue } from "./Zod.ts";
import { applyModifiers, type ZodModifiers } from "./applyModifiers.ts";
import { isCyclic, isDeferred } from "./deferred.ts";
import type { WorkspacePath } from '@skmtc/core/WorkspacePath'

type ZodObjectProps = {
  context: GenerateContextType;
  destinationPath: WorkspacePath;
  objectSchema: OasObject;
  modifiers: ZodModifiers;
  generatorKey: GeneratorKey;
  /** See `ToZodValue`. */
  coerce?: boolean;
};

export class ZodObject extends TsSnippet {
  type = "object" as const;
  recordProperties: Maybe<TypeSystemRecord>;
  objectProperties: Maybe<TypeSystemObjectProperties>;
  content: ZodObjectProperties | ZodCatchall | ZodRecord;
  modifiers: ZodModifiers;
  /**
   * See `isDeferred`. A property defers its own references as a getter;
   * the record beside the properties has no property to do that, and
   * `.catchall` reads the shape when it is called (zod 4.1 to 4.5), which
   * runs a getter beside it at module load.
   */
  deferred: boolean;
  /** See `isCyclic`: a property or the record holds a reference in the cycle. */
  cyclic: boolean;

  constructor({
    context,
    generatorKey,
    destinationPath,
    objectSchema,
    modifiers,
    coerce = false,
  }: ZodObjectProps) {
    super({ context, generatorKey, stackTrail: objectSchema.stackTrail.clone() });

    this.modifiers = modifiers;

    const { properties, required } = objectSchema;

    const hasProperties = !isEmpty(properties);

    const record: Maybe<ZodRecord> = objectSchema.additionalProperties.map((schema) =>
      new ZodRecord({ context, generatorKey, destinationPath, schema, coerce })
    );

    const object = new ZodObjectProperties({
      context,
      generatorKey,
      destinationPath,
      properties,
      required, // 'required' here refers to the object's properties, not object itself,
      coerce,
    });
    const values = Object.values(object.properties);

    this.recordProperties = record;
    this.objectProperties = hasProperties ? new Present(object) : nothing;

    this.content = record
      .map((record) => hasProperties ? new ZodCatchall({ context, object, record }) : record)
      .valueOr(object);

    this.deferred = record
      .map((record) => record.deferred || values.some(isDeferred))
      .valueOr(false);

    this.cyclic = values.some(isCyclic) ||
      record.map(({ value }) => isCyclic(value)).valueOr(false);

    this.register({ imports: { zod: ["z"] }, destinationPath });
  }

  override toString(): string {
    return applyModifiers(`${this.content}`, this.modifiers, this.cyclic);
  }
}

type ZodCatchallArgs = {
  context: GenerateContextType;
  object: ZodObjectProperties;
  record: ZodRecord;
};

/**
 * An object with named keys and others: `z.object({…}).catchall(z.string())`.
 * `additionalProperties` covers only the keys `properties` does not name, as
 * `.catchall` does.
 */
class ZodCatchall extends SnippetBase {
  object: ZodObjectProperties;
  record: ZodRecord;

  constructor({ context, object, record }: ZodCatchallArgs) {
    super({ context });

    this.object = object;
    this.record = record;
  }

  override toString(): string {
    return `${this.object}.catchall(${this.record.value})`;
  }
}

type ZodObjectPropertiesArgs = {
  context: GenerateContextType;
  destinationPath: WorkspacePath;
  properties: Record<string, OasSchema | OasRef<"schema"> | CustomValue>;
  required: OasObject["required"];
  generatorKey: GeneratorKey;
  /** See `ToZodValue`. */
  coerce?: boolean;
};

class ZodObjectProperties extends TsSnippet {
  properties: Record<string, TypeSystemValue>;
  required: readonly string[];

  constructor({
    context,
    generatorKey,
    destinationPath,
    properties,
    required,
    coerce = false,
  }: ZodObjectPropertiesArgs) {
    super({ context, generatorKey });

    this.required = required;

    this.properties = Object.fromEntries(
      Object.entries(properties).map(([key, property]) => {
        const value = toZodValue({
          destinationPath,
          schema: property,
          required: required.includes(key),
          context,
          coerce,
        });

        return [key, value];
      }),
    );
  }

  override toString(): string {
    return `z.object({${
      Object.entries(this.properties)
        .map(([key, value]) => {
          // Quoted and escaped only when it is not an identifier: `'a-b'`,
          // `'a\'b'`.
          const formattedKey = handleKey(key);

          // zod 4 reads a getter's schema when it parses, not when the
          // module loads, and infers the object's type through it.
          return isDeferred(value)
            ? `get ${formattedKey}() { return ${value} }`
            : `${formattedKey}: ${value}`;
        })
        .join(", ")
    }})`;
  }
}

type ZodRecordArgs = {
  context: GenerateContextType;
  destinationPath: WorkspacePath;
  /** The schema of each value. */
  schema: OasSchema | OasRef<"schema">;
  generatorKey: GeneratorKey;
  /** See `ToZodValue`. */
  coerce?: boolean;
};

class ZodRecord extends TsSnippet {
  value: TypeSystemValue;
  /** See `isDeferred`. */
  deferred: boolean;

  constructor(
    { context, generatorKey, destinationPath, schema, coerce = false }: ZodRecordArgs,
  ) {
    super({ context, generatorKey });

    this.value = toZodValue({ destinationPath, schema, required: true, context, coerce });

    this.deferred = isDeferred(this.value);
  }

  override toString(): string {
    return `z.record(z.string(), ${this.value})`;
  }
}

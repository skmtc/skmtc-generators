# @skmtc/gen-shadcn-table

Shadcn Table generator for [Skmtc](https://skm.tc)

## Stack

gen-shadcn-table inserts definitions of
`@skmtc/gen-tanstack-query-supabase-zod`, `@skmtc/gen-zod` and
`@skmtc/gen-typescript`. Core needs each of them in the stack, so install
them too:

```bash
skmtc install @skmtc/gen-shadcn-table @skmtc/gen-tanstack-query-supabase-zod @skmtc/gen-zod @skmtc/gen-typescript <project name>
```

A generator in the stack generates for every operation or model that it
supports. To write only what gen-shadcn-table inserts, name the other
generators in `settings.skip` of `skmtc.config.json`:

```json
{
  "settings": {
    "skip": ["@skmtc/gen-tanstack-query-supabase-zod", "@skmtc/gen-zod", "@skmtc/gen-typescript"]
  }
}
```

## Output for Cake Shop

Cake Shop is the example API of Skmtc: one OpenAPI document that uses each
part of OpenAPI that Skmtc supports. Each stock generator of operations
shows its output for the operations `listCakes` (`GET /cakes`) and
`createOrder` (`POST /orders`), so you can compare generators.
gen-shadcn-table writes a table only for an operation that answers with a
list of objects, so it shows `listCakes`.

The code below is the output, formatted with `oxfmt` and its default options.
For the same text in your project, put `"format": [{ "formatter": "oxfmt" }]`
in the `settings` of `skmtc.config.json`. Without it, Skmtc does not format
the files.

<!-- cake-shop:start -->

<!-- `deno task golden` writes this block from the `cake-shop/` folder. Do not edit it. -->

`src/tables/CakesTable.generated.tsx`:

```tsx
import type { Cake } from "@/types/cake.generated.ts";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { useGetApiCakes } from "@/services/useGetApiCakes.generated.ts";
import { DataTable } from "@/components/data-table/data-table.tsx";

const columns = [];

export const CakesTable = () => {
  const { data } = useGetApiCakes({});

  console.log("useGetApiCakes", data);

  return (
    <div className="flex flex-col gap-4 p-4 w-full">
      <DataTable columns={columns} data={data?.items ?? []} />
    </div>
  );
};
```

<!-- cake-shop:end -->

The [`cake-shop/`](https://github.com/skmtc/skmtc-generators/tree/main/gen-shadcn-table/cake-shop)
folder has the whole output, and
[the document](https://jsr.io/@skmtc/cake-shop) is on JSR.

[OpenAPI edge cases, by generator](https://github.com/skmtc/skmtc-generators/blob/main/EDGE_CASES.md#gen-shadcn-table)
shows what this generator writes for each OpenAPI edge case.

## Limits

- The table has a prop for each required parameter of the operation.
  Optional parameters have no prop.
- A required parameter with the name `key` does not work: React keeps that
  prop.
- An operation that answers with one object that holds a list of objects is
  supported too. To leave it out, name it in `settings.skip`.

## Change what it writes

To change the code that this generator writes, clone it into your project.
Skmtc then runs your copy:

```bash
skmtc clone <project> -g @skmtc/gen-shadcn-table
```

Edit the source in `.skmtc/<project>/gen-shadcn-table/src/`, then run
`skmtc generate <project>`.
[Clone a generator to change the code it writes](https://docs.skmtc.dev/docs/clone-a-generator)
has each step.

## License

[MIT](LICENSE).
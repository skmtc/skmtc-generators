# @skmtc/gen-tanstack-query-fetch-zod

Tanstack Query with Fetch and Zod generator for [Skmtc](https://skm.tc)

## Stack

gen-tanstack-query-fetch-zod inserts definitions of `@skmtc/gen-zod`, which
inserts types of `@skmtc/gen-typescript`. Core needs both generators in the
stack, so install them too:

```bash
skmtc install @skmtc/gen-tanstack-query-fetch-zod @skmtc/gen-zod @skmtc/gen-typescript <project name>
```

A generator in the stack generates for every model that it supports. To write
only what gen-tanstack-query-fetch-zod inserts, name the other two in
`settings.skip` of `skmtc.config.json`:

```json
{ "settings": { "skip": ["@skmtc/gen-zod", "@skmtc/gen-typescript"] } }
```

## Output for Cake Shop

Cake Shop is the example API of Skmtc: one OpenAPI document that uses each
part of OpenAPI that Skmtc supports. Each stock generator of operations
shows its output for the same two operations, `listCakes` (`GET /cakes`)
and `createOrder` (`POST /orders`), so you can compare generators.

The code below is the output, formatted with `oxfmt` and its default options.
For the same text in your project, put `"format": [{ "formatter": "oxfmt" }]`
in the `settings` of `skmtc.config.json`. Without it, Skmtc does not format
the files.

<!-- cake-shop:start -->

<!-- `deno task golden` writes this block from the `cake-shop/` folder. Do not edit it. -->

`src/services/useGetApiCakes.generated.ts`:

```ts
import { cakePage } from "@/types/cakePage.generated.ts";
import type { Flavor } from "@/types/flavor.generated.ts";
import { useQuery, keepPreviousData } from "@tanstack/react-query";

export type UseGetApiCakesArgs = {
  flavor?: Flavor | undefined;
  vegan?: boolean | undefined;
  tags?: Array<string> | undefined;
  limit?: number | undefined;
  cursor?: string | undefined;
  "X-Request-Id"?: string | undefined;
};

export const useGetApiCakes = ({
  flavor,
  vegan,
  tags,
  limit,
  cursor,
  "X-Request-Id": XRequestId,
}: UseGetApiCakesArgs) => {
  const result = useQuery({
    queryKey: ["cakes", flavor, vegan, tags, limit, cursor, XRequestId],
    queryFn: async () => {
      return fetch(
        `/cakes?${new URLSearchParams([
          ...[flavor]
            .flat()
            .flatMap((item) => (item === undefined ? [] : [["flavor", String(item)]])),
          ...[vegan]
            .flat()
            .flatMap((item) => (item === undefined ? [] : [["vegan", String(item)]])),
          ...[tags].flat().flatMap((item) => (item === undefined ? [] : [["tags", String(item)]])),
          ...[limit]
            .flat()
            .flatMap((item) => (item === undefined ? [] : [["limit", String(item)]])),
          ...[cursor]
            .flat()
            .flatMap((item) => (item === undefined ? [] : [["cursor", String(item)]])),
        ])}`,
        {
          method: "GET",
          headers: { ...(XRequestId === undefined ? {} : { "X-Request-Id": String(XRequestId) }) },
        },
      ).then(async (res) => {
        if (!res.ok) {
          throw new Error(await res.text());
        }

        return cakePage.parse(await res.json());
      });
    },
    placeholderData: keepPreviousData,
  });

  return result;
};
```

`src/services/useCreateApiOrders.generated.ts`:

```ts
import type { NewOrder } from "@/types/newOrder.generated.ts";
import { order, type Order } from "@/types/order.generated.ts";
import { useMutation, useQueryClient, UseMutationOptions } from "@tanstack/react-query";

export type UseCreateApiOrdersArgs = { session?: string | undefined; body: NewOrder };

export const useCreateApiOrders = (
  args: UseMutationOptions<Order, Error, UseCreateApiOrdersArgs, unknown> = {},
) => {
  const queryClient = useQueryClient();

  const { onSuccess, ...rest } = args;

  return useMutation({
    mutationFn: async ({ session, body }: UseCreateApiOrdersArgs) => {
      return fetch(`/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }).then(async (res) => {
        if (!res.ok) {
          throw new Error(await res.text());
        }

        return order.parse(await res.json());
      });
    },
    onSuccess: (...successArgs) => {
      // Invalidate and refetch
      void queryClient.invalidateQueries({ queryKey: ["orders"] });

      onSuccess?.(...successArgs);
    },
    ...rest,
  });
};
```

<!-- cake-shop:end -->

The [`cake-shop/`](https://github.com/skmtc/skmtc-generators/tree/main/gen-tanstack-query-fetch-zod/cake-shop)
folder has the whole output, with what this generator inserts from the
other generators of its stack.
[The document](https://jsr.io/@skmtc/cake-shop) is on JSR.

[OpenAPI edge cases, by generator](https://github.com/skmtc/skmtc-generators/blob/main/EDGE_CASES.md#gen-tanstack-query-fetch-zod)
shows what this generator writes for each OpenAPI edge case.

## Change what it writes

To change the code that this generator writes, clone it into your project.
Skmtc then runs your copy:

```bash
skmtc clone <project> -g @skmtc/gen-tanstack-query-fetch-zod
```

Edit the source in `.skmtc/<project>/gen-tanstack-query-fetch-zod/src/`, then
run `skmtc generate <project>`.
[Clone a generator to change the code it writes](https://docs.skmtc.dev/docs/clone-a-generator)
has each step.

## License

[MIT](LICENSE).
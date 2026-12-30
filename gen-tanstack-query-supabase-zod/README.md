# @skmtc/gen-tanstack-query-supabase-zod

Tanstack Query with Supabase and Zod generator for [Skmtc](https://skm.tc)

## Stack

gen-tanstack-query-supabase-zod inserts definitions of `@skmtc/gen-zod`,
which inserts types of `@skmtc/gen-typescript`. Core needs both generators in
the stack, so install them too:

```bash
skmtc install @skmtc/gen-tanstack-query-supabase-zod @skmtc/gen-zod @skmtc/gen-typescript <project name>
```

A generator in the stack generates for every model that it supports. To write
only what gen-tanstack-query-supabase-zod inserts, name the other two in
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
import { supabase } from "@/lib/supabase";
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
      const { data, error } = await supabase.functions.invoke(`/cakes`, {
        method: "GET",
      });

      if (error) {
        throw error;
      }

      return cakePage.parse(data);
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
import { supabase } from "@/lib/supabase";
import { useMutation, useQueryClient, UseMutationOptions } from "@tanstack/react-query";

export type UseCreateApiOrdersArgs = { session?: string | undefined; body: NewOrder };

export const useCreateApiOrders = (
  args: UseMutationOptions<Order, Error, UseCreateApiOrdersArgs, unknown> = {},
) => {
  const queryClient = useQueryClient();

  const { onSuccess, ...rest } = args;

  return useMutation({
    mutationFn: async ({ session, body }: UseCreateApiOrdersArgs) => {
      const { data, error } = await supabase.functions.invoke(`/orders`, {
        method: "POST",
        body,
      });

      if (error) {
        throw error;
      }

      return order.parse(data);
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

The [`cake-shop/`](https://github.com/skmtc/skmtc-generators/tree/main/gen-tanstack-query-supabase-zod/cake-shop)
folder has the whole output, with what this generator inserts from the
other generators of its stack.
[The document](https://jsr.io/@skmtc/cake-shop) is on JSR.

[OpenAPI edge cases, by generator](https://github.com/skmtc/skmtc-generators/blob/main/EDGE_CASES.md#gen-tanstack-query-supabase-zod)
shows what this generator writes for each OpenAPI edge case.

## Change what it writes

To change the code that this generator writes, clone it into your project.
Skmtc then runs your copy:

```bash
skmtc clone <project> -g @skmtc/gen-tanstack-query-supabase-zod
```

Edit the source in `.skmtc/<project>/gen-tanstack-query-supabase-zod/src/`,
then run `skmtc generate <project>`.
[Clone a generator to change the code it writes](https://docs.skmtc.dev/docs/clone-a-generator)
has each step.

## License

[MIT](LICENSE).
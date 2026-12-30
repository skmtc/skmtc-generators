# @skmtc/gen-shadcn-form

Shadcn Form generator for [Skmtc](https://skm.tc)

## Stack

gen-shadcn-form inserts definitions of `@skmtc/gen-shadcn-select`,
`@skmtc/gen-tanstack-query-supabase-zod`, `@skmtc/gen-zod` and
`@skmtc/gen-typescript`. Core needs each of them in the stack, so install
them too:

```bash
skmtc install @skmtc/gen-shadcn-form @skmtc/gen-shadcn-select @skmtc/gen-tanstack-query-supabase-zod @skmtc/gen-zod @skmtc/gen-typescript <project name>
```

A generator in the stack generates for every operation or model that it
supports. To write only what gen-shadcn-form inserts, name the other
generators in `settings.skip` of `skmtc.config.json`:

```json
{
  "settings": {
    "skip": [
      "@skmtc/gen-shadcn-select",
      "@skmtc/gen-tanstack-query-supabase-zod",
      "@skmtc/gen-zod",
      "@skmtc/gen-typescript"
    ]
  }
}
```

## Output for Cake Shop

Cake Shop is the example API of Skmtc: one OpenAPI document that uses each
part of OpenAPI that Skmtc supports. Each stock generator of operations
shows its output for the operations `listCakes` (`GET /cakes`) and
`createOrder` (`POST /orders`), so you can compare generators.
gen-shadcn-form writes a form only for an operation that has a request
body, so it shows `createOrder`.

The code below is the output, formatted with `oxfmt` and its default options.
For the same text in your project, put `"format": [{ "formatter": "oxfmt" }]`
in the `settings` of `skmtc.config.json`. Without it, Skmtc does not format
the files.

<!-- cake-shop:start -->

<!-- `deno task golden` writes this block from the `cake-shop/` folder. Do not edit it. -->

`src/forms/CreateOrdersForm.generated.tsx`:

```tsx
import { type NewOrder, newOrder } from "@/types/newOrder.generated.ts";
import { StringField } from "@/components/fields/string-field";
import { IntegerField } from "@/components/fields/integer-field";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TableCell, TableRow } from "@/components/ui/table";
import { RenderRowProps, ListInput } from "@/components/fields/list-input";
import { CheckboxField } from "@/components/fields/checkbox-field";
import { useCreateApiOrders } from "@/services/useCreateApiOrders.generated.ts";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Form } from "@/components/ui/form";
import { useLens } from "@hookform/lenses";
import { useEffect } from "react";

export type CreateOrdersFormProps = {
  session?: string | undefined;
  defaultValues?: Required<NewOrder>;
  onSuccess?: () => void;
};

export type CreateOrdersFormPathParams = Record<string, never>;

export const CreateOrdersForm = (props: CreateOrdersFormProps) => {
  const form = useForm<Required<NewOrder>>({
    resolver: zodResolver(newOrder.required()),
    defaultValues: props.defaultValues,
  });

  const lens = useLens(form);

  const mutator = useCreateApiOrders();

  useEffect(() => {
    if (mutator.isSuccess && props.onSuccess) {
      props.onSuccess();
    }
  }, [mutator.isSuccess]);

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit((body, event) => {
          event?.preventDefault();

          mutator.mutate({ ...props, body });
        })}
        className="flex flex-col flex-1 gap-4 p-4"
      >
        <StringField lens={lens.focus(`customerId`).defined()} label="customerId" />
        <ListInput
          label="items"
          lens={lens.focus(`items`).defined()}
          headers={["cakeId", "quantity", "message"]}
          itemName="items"
          renderRow={({ row, index, remove }: RenderRowProps) => (
            <TableRow key={row.id}>
              <TableCell className="px-2">
                <StringField lens={lens.focus(`items.${index}.cakeId`).defined()} />
              </TableCell>
              <TableCell className="px-2">
                <IntegerField lens={lens.focus(`items.${index}.quantity`).defined()} />
              </TableCell>
              <TableCell className="px-2">
                <StringField lens={lens.focus(`items.${index}.message`).defined()} />
              </TableCell>
              <TableCell className="px-1">
                <Button type="button" size="sm" variant="ghost" onClick={() => remove(index)}>
                  <X className="h-3.5 w-3.5" />
                </Button>
              </TableCell>
            </TableRow>
          )}
        />
        <StringField lens={lens.focus(`delivery`).defined()} label="delivery" />
        <IntegerField lens={lens.focus(`priority`).defined()} label="priority" />
        <CheckboxField lens={lens.focus(`giftWrap`).defined()} label="giftWrap" />
        <StringField lens={lens.focus(`notes`).defined()} label="notes" />

        <Button type="submit">Submit</Button>
      </form>
    </Form>
  );
};
```

<!-- cake-shop:end -->

The [`cake-shop/`](https://github.com/skmtc/skmtc-generators/tree/main/gen-shadcn-form/cake-shop)
folder has the whole output, and
[the document](https://jsr.io/@skmtc/cake-shop) is on JSR.

[OpenAPI edge cases, by generator](https://github.com/skmtc/skmtc-generators/blob/main/EDGE_CASES.md#gen-shadcn-form)
shows what this generator writes for each OpenAPI edge case.

## Change what it writes

To change the code that this generator writes, clone it into your project.
Skmtc then runs your copy:

```bash
skmtc clone <project> -g @skmtc/gen-shadcn-form
```

Edit the source in `.skmtc/<project>/gen-shadcn-form/src/`, then run
`skmtc generate <project>`.
[Clone a generator to change the code it writes](https://docs.skmtc.dev/docs/clone-a-generator)
has each step.

## License

[MIT](LICENSE).
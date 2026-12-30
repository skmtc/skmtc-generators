# @skmtc/gen-shadcn-select

Shadcn Select generator for [Skmtc](https://skm.tc)

## Stack

gen-shadcn-select inserts definitions of
`@skmtc/gen-tanstack-query-supabase-zod`, `@skmtc/gen-zod` and
`@skmtc/gen-typescript`. Core needs each of them in the stack, so install
them too:

```bash
skmtc install @skmtc/gen-shadcn-select @skmtc/gen-tanstack-query-supabase-zod @skmtc/gen-zod @skmtc/gen-typescript <project name>
```

A generator in the stack generates for every operation or model that it
supports. To write only what gen-shadcn-select inserts, name the other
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
gen-shadcn-select writes a select only for a `GET` operation that answers
with a list of objects that have an `id`, so it shows `listCakes`.

The code below is the output, formatted with `oxfmt` and its default options.
For the same text in your project, put `"format": [{ "formatter": "oxfmt" }]`
in the `settings` of `skmtc.config.json`. Without it, Skmtc does not format
the files.

<!-- cake-shop:start -->

<!-- `deno task golden` writes this block from the `cake-shop/` folder. Do not edit it. -->

`src/inputs/CakesSelect.generated.tsx`:

```tsx
import { useGetApiCakes } from "@/services/useGetApiCakes.generated.ts";
import {
  SelectItem,
  Select,
  SelectContent,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select.tsx";
import { FormField, FormItem, FormLabel, FormControl, FormMessage } from "@/components/ui/form";
import { Lens } from "@hookform/lenses";

export type CakesSelectProps = {
  onChange: (value: string) => void;
  value: string;
  placeholder?: string;
};

export const CakesSelect = (props: CakesSelectProps) => {
  const { data } = useGetApiCakes({});

  return (
    <Select onValueChange={props.onChange} defaultValue={props.value}>
      <SelectTrigger className="w-full">
        <SelectValue placeholder={props.placeholder} />
      </SelectTrigger>
      <SelectContent>
        {data?.items?.map((item) => (
          <SelectItem key={item.id} value={String(item.id)}>
            {item.id}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};

export type CakesSelectFieldProps = {
  lens: Lens<string>;
  label?: string;
  placeholder?: string;
};

export const CakesSelectField = ({
  label,
  lens,
  placeholder,
  ...params
}: CakesSelectFieldProps) => {
  if (!lens) {
    return null;
  }

  const { control, name } = lens.interop();

  return (
    <FormField
      control={control}
      name={name}
      render={({ field: { onChange, value } }) => (
        <FormItem className="flex flex-col gap-2 px-px">
          {label && <FormLabel>{label}</FormLabel>}
          <FormControl>
            <CakesSelect {...params} onChange={onChange} value={value} placeholder={placeholder} />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
};
```

<!-- cake-shop:end -->

The [`cake-shop/`](https://github.com/skmtc/skmtc-generators/tree/main/gen-shadcn-select/cake-shop)
folder has the whole output, and
[the document](https://jsr.io/@skmtc/cake-shop) is on JSR.

[OpenAPI edge cases, by generator](https://github.com/skmtc/skmtc-generators/blob/main/EDGE_CASES.md#gen-shadcn-select)
shows what this generator writes for each OpenAPI edge case.

## Limits

- The value of an option is the `id` of the item, as text. A list whose
  items have no `id`, or an `id` that is not a string or a number, gets no
  select. To use another property, clone the generator.
- The `input` setting changes what an option shows. It does not change the
  value.
- The select and its field have a prop for each required parameter of the
  operation. Optional parameters have no prop.
- A required parameter with the name `value`, `key`, `label`, `lens`,
  `placeholder` or `onChange` clashes with a prop of the component.
- An operation that answers with one object that holds a list of objects is
  supported too, when the items have an `id`. To leave it out, name it in
  `settings.skip`.

## Change what it writes

To change the code that this generator writes, clone it into your project.
Skmtc then runs your copy:

```bash
skmtc clone <project> -g @skmtc/gen-shadcn-select
```

Edit the source in `.skmtc/<project>/gen-shadcn-select/src/`, then run
`skmtc generate <project>`.
[Clone a generator to change the code it writes](https://docs.skmtc.dev/docs/clone-a-generator)
has each step.

## License

[MIT](LICENSE).
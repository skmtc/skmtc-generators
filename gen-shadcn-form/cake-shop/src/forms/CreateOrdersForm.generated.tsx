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

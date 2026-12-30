import { type Cake, cake } from "@/types/cake.generated.ts";
import { StringField } from "@/components/fields/string-field";
import { SelectField } from "@/components/fields/select-field";
import { SelectItem } from "@/components/ui/select";
import { IntegerField } from "@/components/fields/integer-field";
import { CheckboxField } from "@/components/fields/checkbox-field";
import { NumberField } from "@/components/fields/number-field";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TableCell, TableRow } from "@/components/ui/table";
import { RenderRowProps, ListInput } from "@/components/fields/list-input";
import { useUpdateApiCakesCakeId } from "@/services/useUpdateApiCakesCakeId.generated.ts";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Form } from "@/components/ui/form";
import { useLens } from "@hookform/lenses";
import { useEffect } from "react";

export type UpdateCakesCakeIdFormProps = {
  cakeId: string;
  defaultValues?: Required<Cake>;
  onSuccess?: () => void;
};

export type UpdateCakesCakeIdFormPathParams = { cakeId: string };

export const UpdateCakesCakeIdForm = (props: UpdateCakesCakeIdFormProps) => {
  const form = useForm<Required<Cake>>({
    resolver: zodResolver(cake.required()),
    defaultValues: props.defaultValues,
  });

  const lens = useLens(form);

  const mutator = useUpdateApiCakesCakeId();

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
        <StringField lens={lens.focus(`id`).defined()} label="id" />
        <StringField lens={lens.focus(`name`).defined()} label="name" />
        <StringField lens={lens.focus(`sku`).defined()} label="sku" />
        <SelectField lens={lens.focus(`flavor`).defined()} label="flavor">
          <SelectItem value="chocolate">chocolate</SelectItem>
          <SelectItem value="vanilla">vanilla</SelectItem>
          <SelectItem value="lemon">lemon</SelectItem>
          <SelectItem value="carrot">carrot</SelectItem>
          <SelectItem value="red-velvet">red-velvet</SelectItem>
        </SelectField>

        <IntegerField lens={lens.focus(`price.amount`).defined()} label="price.amount" />
        <SelectField lens={lens.focus(`price.currency`).defined()} label="price.currency">
          <SelectItem value="EUR">EUR</SelectItem>
          <SelectItem value="USD">USD</SelectItem>
          <SelectItem value="GBP">GBP</SelectItem>
        </SelectField>

        <IntegerField lens={lens.focus(`layers`).defined()} label="layers" />
        <CheckboxField lens={lens.focus(`vegan`).defined()} label="vegan" />
        <NumberField lens={lens.focus(`rating`).defined()} label="rating" />
        <ListInput
          label="tags"
          lens={lens.focus(`tags`).defined()}
          headers={["temp"]}
          itemName="tags"
          renderRow={({ row, index, remove }: RenderRowProps) => (
            <TableRow key={row.id}>
              <TableCell className="px-3">
                <StringField lens={lens.focus(`tags.${index}`).defined()} />
              </TableCell>
              <TableCell className="px-1">
                <Button type="button" size="sm" variant="ghost" onClick={() => remove(index)}>
                  <X className="h-3.5 w-3.5" />
                </Button>
              </TableCell>
            </TableRow>
          )}
        />
        <StringField lens={lens.focus(`decoration`).defined()} label="decoration" />

        <StringField lens={lens.focus(`recipeNotes`).defined()} label="recipeNotes" />
        <StringField lens={lens.focus(`shape`).defined()} label="shape" />
        <StringField lens={lens.focus(`retiredAt`).defined()} label="retiredAt" />
        <StringField lens={lens.focus(`createdAt`).defined()} label="createdAt" />

        <Button type="submit">Submit</Button>
      </form>
    </Form>
  );
};

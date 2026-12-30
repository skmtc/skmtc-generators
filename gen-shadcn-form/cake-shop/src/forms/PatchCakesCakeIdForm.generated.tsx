import {
  type PatchApiCakesCakeIdBody,
  patchApiCakesCakeIdBody,
} from "@/types/patchApiCakesCakeIdBody.generated.ts";
import { StringField } from "@/components/fields/string-field";
import { IntegerField } from "@/components/fields/integer-field";
import { SelectField } from "@/components/fields/select-field";
import { SelectItem } from "@/components/ui/select";
import { CheckboxField } from "@/components/fields/checkbox-field";
import { usePatchApiCakesCakeId } from "@/services/usePatchApiCakesCakeId.generated.ts";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Form } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { useLens } from "@hookform/lenses";
import { useEffect } from "react";

export type PatchCakesCakeIdFormProps = {
  cakeId: string;
  defaultValues?: Required<PatchApiCakesCakeIdBody>;
  onSuccess?: () => void;
};

export type PatchCakesCakeIdFormPathParams = { cakeId: string };

export const PatchCakesCakeIdForm = (props: PatchCakesCakeIdFormProps) => {
  const form = useForm<Required<PatchApiCakesCakeIdBody>>({
    resolver: zodResolver(patchApiCakesCakeIdBody.required()),
    defaultValues: props.defaultValues,
  });

  const lens = useLens(form);

  const mutator = usePatchApiCakesCakeId();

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
        <StringField lens={lens.focus(`name`).defined()} label="name" />

        <IntegerField lens={lens.focus(`price.amount`).defined()} label="price.amount" />
        <SelectField lens={lens.focus(`price.currency`).defined()} label="price.currency">
          <SelectItem value="EUR">EUR</SelectItem>
          <SelectItem value="USD">USD</SelectItem>
          <SelectItem value="GBP">GBP</SelectItem>
        </SelectField>

        <CheckboxField lens={lens.focus(`vegan`).defined()} label="vegan" />

        <Button type="submit">Submit</Button>
      </form>
    </Form>
  );
};

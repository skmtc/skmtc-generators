import { useGetApiCategories } from "@/services/useGetApiCategories.generated.ts";
import {
  SelectItem,
  Select,
  SelectContent,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select.tsx";
import { FormField, FormItem, FormLabel, FormControl, FormMessage } from "@/components/ui/form";
import { Lens } from "@hookform/lenses";

export type CategoriesSelectProps = {
  onChange: (value: string) => void;
  value: string;
  placeholder?: string;
};

export const CategoriesSelect = (props: CategoriesSelectProps) => {
  const { data } = useGetApiCategories();

  return (
    <Select onValueChange={props.onChange} defaultValue={props.value}>
      <SelectTrigger className="w-full">
        <SelectValue placeholder={props.placeholder} />
      </SelectTrigger>
      <SelectContent>
        {data?.map((item) => (
          <SelectItem key={item.id} value={item.id}>
            {item.id}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
};

export type CategoriesSelectFieldProps = {
  lens: Lens<string>;
  label?: string;
  placeholder?: string;
};

export const CategoriesSelectField = ({
  label,
  lens,
  placeholder,
  ...pathParams
}: CategoriesSelectFieldProps) => {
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
            <CategoriesSelect
              {...pathParams}
              onChange={onChange}
              value={value}
              placeholder={placeholder}
            />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
};

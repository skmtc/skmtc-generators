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
          <SelectItem key={item.id} value={item.id}>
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
  ...pathParams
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
            <CakesSelect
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

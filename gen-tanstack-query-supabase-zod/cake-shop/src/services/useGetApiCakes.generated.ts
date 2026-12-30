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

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

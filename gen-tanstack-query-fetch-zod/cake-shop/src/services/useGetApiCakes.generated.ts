import {cakePage} from '@/types/cakePage.generated.ts'
import type {Flavor} from '@/types/flavor.generated.ts'
import {useQuery, keepPreviousData} from '@tanstack/react-query'

export type UseGetApiCakesArgs = {flavor?: Flavor | undefined, vegan?: boolean | undefined, tags?: Array<string> | undefined, limit?: number | undefined, cursor?: string | undefined, 'X-Request-Id'?: string | undefined};

export const useGetApiCakes = ({flavor, vegan, tags, limit, cursor, 'X-Request-Id': XRequestId}: UseGetApiCakesArgs) => {      
      const result = useQuery({
        queryKey: ['cakes', flavor, vegan, tags, limit, cursor, XRequestId],
        queryFn: async () => {
      const res = await fetch(`/cakes`, {
        method: 'GET',
      })

      if (!res.ok) {
        const error = await res.text()
        throw new Error(error)
      }

      const data = await res.json()

      return cakePage.parse(data)
    },
        placeholderData: keepPreviousData
      })

      return result
    };

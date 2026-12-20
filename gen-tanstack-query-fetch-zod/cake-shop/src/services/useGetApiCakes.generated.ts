import {cakePage} from '@/types/cakePage.generated.ts'
import type {Flavor} from '@/types/flavor.generated.ts'
import {useQuery, keepPreviousData} from '@tanstack/react-query'

export type UseGetApiCakesArgs = {flavor?: Flavor | undefined, vegan?: boolean | undefined, tags?: Array<string> | undefined, limit?: number | undefined, cursor?: string | undefined, 'X-Request-Id'?: string | undefined};

export const useGetApiCakes = ({flavor, vegan, tags, limit, cursor, 'X-Request-Id': XRequestId}: UseGetApiCakesArgs) => {      
      const result = useQuery({
        queryKey: ['cakes', flavor, vegan, tags, limit, cursor, XRequestId],
        queryFn: async () => {
      const search = new URLSearchParams()
      for (const item of [flavor].flat()) {
        if (item !== undefined) search.append('flavor', String(item))
      }
      for (const item of [vegan].flat()) {
        if (item !== undefined) search.append('vegan', String(item))
      }
      for (const item of [tags].flat()) {
        if (item !== undefined) search.append('tags', String(item))
      }
      for (const item of [limit].flat()) {
        if (item !== undefined) search.append('limit', String(item))
      }
      for (const item of [cursor].flat()) {
        if (item !== undefined) search.append('cursor', String(item))
      }
      const query = search.toString()

      const res = await fetch(`/cakes${query === '' ? '' : `?${query}`}`, {
        method: 'GET',
        headers: { ...(XRequestId === undefined ? {} : { 'X-Request-Id': String(XRequestId) }) },
      })

      if (!res.ok) {
        throw new Error(await res.text())
      }

      return cakePage.parse(await res.json())
    },
        placeholderData: keepPreviousData
      })

      return result
    };

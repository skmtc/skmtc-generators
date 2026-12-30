import {getApiCategoriesResponse} from '@/types/getApiCategoriesResponse.generated.ts'
import {useQuery, keepPreviousData} from '@tanstack/react-query'

export type UseGetApiCategoriesArgs = Record<string, never>;

export const useGetApiCategories = () => {      
      const result = useQuery({
        queryKey: ['cakes'],
        queryFn: async () => {
      return fetch(`/categories`, {
        method: 'GET',
        
        
      }).then(async (res) => {
        if (!res.ok) {
          throw new Error(await res.text())
        }

        return getApiCategoriesResponse.parse(await res.json())
      })
    },
        placeholderData: keepPreviousData
      })

      return result
    };

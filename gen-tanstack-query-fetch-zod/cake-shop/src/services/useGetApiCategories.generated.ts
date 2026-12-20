import {category} from '@/types/category.generated.ts'
import {z} from 'zod'
import {useQuery, keepPreviousData} from '@tanstack/react-query'

export const useGetApiCategoriesResponse = z.array(category);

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

        return useGetApiCategoriesResponse.parse(await res.json())
      })
    },
        placeholderData: keepPreviousData
      })

      return result
    };

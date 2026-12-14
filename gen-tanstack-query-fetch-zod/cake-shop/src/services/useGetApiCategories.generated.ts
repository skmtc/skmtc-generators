import {category} from '@/types/category.generated.ts'
import {z} from 'zod'
import {useQuery, keepPreviousData} from '@tanstack/react-query'

export const useGetApiCategoriesResponse = z.array(category);

export type UseGetApiCategoriesArgs = Record<string, never>;

export const useGetApiCategories = () => {      
      const result = useQuery({
        queryKey: ['cakes'],
        queryFn: async () => {
      const res = await fetch(`/categories`, {
        method: 'GET',
      })

      if (!res.ok) {
        const error = await res.text()
        throw new Error(error)
      }

      const data = await res.json()

      return useGetApiCategoriesResponse.parse(data)
    },
        placeholderData: keepPreviousData
      })

      return result
    };

import {category} from '@/types/category.generated.ts'
import {z} from 'zod'
import {supabase} from '@/lib/supabase'
import {useQuery, keepPreviousData} from '@tanstack/react-query'

export const useGetApiCategoriesResponse = z.array(category);

export type UseGetApiCategoriesArgs = Record<string, never>;

export const useGetApiCategories = () => {      
      const result = useQuery({
        queryKey: ['cakes'],
        queryFn: async () => {
      const { data, error } = await supabase.functions.invoke(`/categories`, {
        method: 'GET',
      })

      if (error) {
        throw error
      }

      return useGetApiCategoriesResponse.parse(data)
    },
        placeholderData: keepPreviousData
      })

      return result
    };

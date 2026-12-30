import {getApiCategoriesResponse} from '@/types/getApiCategoriesResponse.generated.ts'
import {supabase} from '@/lib/supabase'
import {useQuery, keepPreviousData} from '@tanstack/react-query'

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

      return getApiCategoriesResponse.parse(data)
    },
        placeholderData: keepPreviousData
      })

      return result
    };

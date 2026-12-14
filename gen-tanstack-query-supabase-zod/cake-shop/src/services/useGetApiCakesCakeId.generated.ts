import {cake} from '@/types/cake.generated.ts'
import {supabase} from '@/lib/supabase'
import {useQuery} from '@tanstack/react-query'

export type UseGetApiCakesCakeIdArgs = {cakeId: string};

export const useGetApiCakesCakeId = ({cakeId}: UseGetApiCakesCakeIdArgs) => {
      const result = useQuery({
        queryKey: ['cakes', cakeId],
        queryFn: async () => {
      const { data, error } = await supabase.functions.invoke(`/cakes/${cakeId}`, {
        method: 'GET'
      })

      if (error) {
        throw error
      }

      return cake.parse(data)
    }
      })

      return result
    };

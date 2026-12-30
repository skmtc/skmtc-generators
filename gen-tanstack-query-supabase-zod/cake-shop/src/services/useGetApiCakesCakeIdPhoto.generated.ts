import {supabase} from '@/lib/supabase'
import {useQuery} from '@tanstack/react-query'

export type UseGetApiCakesCakeIdPhotoArgs = {cakeId: string};

export const useGetApiCakesCakeIdPhoto = ({cakeId}: UseGetApiCakesCakeIdPhotoArgs) => {
      const result = useQuery({
        queryKey: ['cakes', cakeId],
        queryFn: async () => {
      const { data, error } = await supabase.functions.invoke(`/cakes/${cakeId}/photo`, {
        method: 'GET'
      })

      if (error) {
        throw error
      }

      return
    }
      })

      return result
    };

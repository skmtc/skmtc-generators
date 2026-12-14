import {z} from 'zod'
import {useQuery} from '@tanstack/react-query'

export type UseGetApiCakesCakeIdPhotoArgs = {cakeId: string};

export const useGetApiCakesCakeIdPhotoResponse = z.void();

export const useGetApiCakesCakeIdPhoto = ({cakeId}: UseGetApiCakesCakeIdPhotoArgs) => {
      const result = useQuery({
        queryKey: ['cakes', cakeId],
        queryFn: async () => {
      const res = await fetch(`/cakes/${cakeId}/photo`, {
        method: 'GET'
      })

      if (!res.ok) {
        const error = await res.text()
        throw new Error(error)
      }
    
      const data = await res.json()

      return useGetApiCakesCakeIdPhotoResponse.parse(data)
    }
      })

      return result
    };

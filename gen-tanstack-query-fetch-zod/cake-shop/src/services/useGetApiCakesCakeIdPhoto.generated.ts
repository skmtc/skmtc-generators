import {z} from 'zod'
import {useQuery} from '@tanstack/react-query'

export type UseGetApiCakesCakeIdPhotoArgs = {cakeId: string};

export const useGetApiCakesCakeIdPhotoResponse = z.void();

export const useGetApiCakesCakeIdPhoto = ({cakeId}: UseGetApiCakesCakeIdPhotoArgs) => {
      const result = useQuery({
        queryKey: ['cakes', cakeId],
        queryFn: async () => {
      const res = await fetch(`/cakes/${cakeId}/photo`, {
        method: 'GET',
      })

      if (!res.ok) {
        throw new Error(await res.text())
      }

      return
    }
      })

      return result
    };

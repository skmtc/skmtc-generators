import {cake} from '@/types/cake.generated.ts'
import {useQuery} from '@tanstack/react-query'

export type UseGetApiCakesCakeIdArgs = {cakeId: string};

export const useGetApiCakesCakeId = ({cakeId}: UseGetApiCakesCakeIdArgs) => {
      const result = useQuery({
        queryKey: ['cakes', cakeId],
        queryFn: async () => {
      return fetch(`/cakes/${cakeId}`, {
        method: 'GET',
        
        
      }).then(async (res) => {
        if (!res.ok) {
          throw new Error(await res.text())
        }

        return cake.parse(await res.json())
      })
    }
      })

      return result
    };

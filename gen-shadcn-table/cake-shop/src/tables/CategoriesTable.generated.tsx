import type {Category} from '@/types/category.generated.ts'
import {DataTableColumnHeader} from '@/components/data-table/data-table-column-header'
import {useGetApiCategories} from '@/services/useGetApiCategories.generated.ts'
import {DataTable} from '@/components/data-table/data-table.tsx'

const columns = [];

export const CategoriesTable = () => {
  const { data } = useGetApiCategories({})

  console.log("useGetApiCategories", data)

  return (
  <div className="flex flex-col gap-4 p-4 w-full">
    
      
      
    
    <DataTable
      columns={columns}
      data={data ?? []}
    />
  </div>
  )
};

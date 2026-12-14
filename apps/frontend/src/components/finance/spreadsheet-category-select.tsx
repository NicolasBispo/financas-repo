import { useUpdateSpreadsheetRow } from '@/hooks/use-finance'
import { spreadsheetRowPayload } from '@/lib/spreadsheet-row'
import type { Category, SpreadsheetRow } from '@/types/finance'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

interface Props {
  row: SpreadsheetRow
  categories: Category[]
}

export function SpreadsheetCategorySelect({ row, categories }: Props) {
  const updateRow = useUpdateSpreadsheetRow()
  const sorted = [...categories].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))

  function handleChange(next: string) {
    const categoryId = Number(next)
    if (categoryId === row.categoryId) return
    updateRow.mutate({ id: row.id, payload: spreadsheetRowPayload(row, { categoryId }) })
  }

  return (
    <Select value={String(row.categoryId)} onValueChange={handleChange} disabled={updateRow.isPending}>
      <SelectTrigger className="h-8 w-full min-w-36 max-w-48 border-dashed">
        <SelectValue placeholder="Categoria">
          <span className="flex items-center gap-2 truncate">
            <span
              className="size-2 shrink-0 rounded-full"
              style={{ backgroundColor: row.categoryColorHex ?? 'var(--muted-foreground)' }}
            />
            <span className="truncate">{row.categoryLabel}</span>
          </span>
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {sorted.map((category) => (
          <SelectItem key={category.id} value={String(category.id)}>
            <span className="flex items-center gap-2">
              <span
                className="size-2 shrink-0 rounded-full"
                style={{ backgroundColor: category.colorHex ?? 'var(--muted-foreground)' }}
              />
              {category.name}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

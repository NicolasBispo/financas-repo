import { ChevronDown } from 'lucide-react'
import type { Category } from '@/types/finance'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

interface Props {
  categories: Category[]
  selected: number[]
  onChange: (values: number[]) => void
}

function labelForSelection(selected: number[], categories: Category[]): string {
  if (selected.length === 0) return 'Todas as categorias'

  const names = selected.map((id) => categories.find((category) => category.id === id)?.name ?? String(id))
  if (names.length <= 2) return names.join(', ')
  return `${names.length} categorias`
}

export function CategoryMultiSelect({ categories, selected, onChange }: Props) {
  const sorted = [...categories].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))

  function toggle(id: number) {
    onChange(selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id])
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" className="h-9 w-52 justify-between font-normal">
          <span className="truncate">{labelForSelection(selected, categories)}</span>
          <ChevronDown className="size-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-60 p-2" align="start">
        {selected.length > 0 ? (
          <Button
            variant="ghost"
            size="sm"
            className="mb-1 h-7 w-full justify-start px-2 text-xs text-muted-foreground"
            onClick={() => onChange([])}
          >
            Limpar seleção
          </Button>
        ) : null}
        <div className="max-h-72 space-y-1 overflow-y-auto">
          {sorted.map((category) => (
            <label
              key={category.id}
              className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 hover:bg-muted"
            >
              <Checkbox
                checked={selected.includes(category.id)}
                onCheckedChange={() => toggle(category.id)}
              />
              <span
                className="size-2 shrink-0 rounded-full"
                style={{ backgroundColor: category.colorHex ?? 'var(--muted-foreground)' }}
              />
              <Label className="cursor-pointer truncate font-normal">{category.name}</Label>
            </label>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  )
}

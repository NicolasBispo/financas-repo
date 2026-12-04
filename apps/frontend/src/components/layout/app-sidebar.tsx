import { Link, getRouteApi } from '@tanstack/react-router'
import { Wallet } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useMonth } from '@/hooks/use-month'
import { useMonthBills } from '@/hooks/use-month-bills'
import { navItems } from './nav-config'
import { UserMenu } from './user-menu'

const authedRoute = getRouteApi('/_authed')

// Number of bills still open in the selected month, shown next to "Resumo".
export function useOpenBillsCount(): number {
  const search = authedRoute.useSearch()
  const { year, month, range } = useMonth(search)
  return useMonthBills(range, year, month).openExpenseCount
}

export function OpenBillsBadge({ count }: { count: number }) {
  if (count <= 0) return null
  return (
    <span
      className="ml-auto rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-amber-700 dark:text-amber-400"
      title={`${count} ${count === 1 ? 'conta' : 'contas'} em aberto neste mês`}
    >
      {count}
    </span>
  )
}

export function AppSidebar() {
  const openCount = useOpenBillsCount()

  return (
    <aside className="sticky top-0 hidden h-svh w-60 shrink-0 flex-col border-r border-border bg-sidebar md:flex">
      <div className="flex h-14 items-center gap-2 border-b border-border px-4">
        <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <Wallet className="size-4" />
        </div>
        <span className="text-sm font-semibold">Finanças</span>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto p-3">
        {navItems.map((item) => (
          <Link
            key={item.to}
            to={item.to}
            className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            activeProps={{
              className: cn('bg-muted text-foreground'),
            }}
          >
            <item.icon className="size-4" />
            {item.label}
            {item.to === '/dashboard' ? <OpenBillsBadge count={openCount} /> : null}
          </Link>
        ))}
      </nav>

      <div className="border-t border-border p-2">
        <UserMenu />
      </div>
    </aside>
  )
}

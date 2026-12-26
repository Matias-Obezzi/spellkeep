import { useState, type ReactNode } from 'react'
import { Icon, type IconName } from './Icon.tsx'

/** Something most players don't need to read now, one tap away. Those that share `group` open one at a time. */
export const Fold = ({ title, value, group, children }: { title: string; value?: ReactNode; group?: string; children: ReactNode }) => (
  <details name={group} className="group tile">
    <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-3 leading-tight [&::-webkit-details-marker]:hidden">
      <span className="flex-1 font-extrabold">{title}</span>
      {value && <span className="text-right font-bold text-gold">{value}</span>}
      <Icon name="down" className="size-4 shrink-0 text-soft transition-transform group-open:rotate-180" />
    </summary>
    <div className="px-3 pb-3">{children}</div>
  </details>
)

/** A way to play: one line with its button, and the details for who asks for them. */
export function Battle({ icon, title, sub, action, open: atFirst = false, children }: { icon: IconName; title: string; sub: ReactNode; action?: ReactNode; open?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(atFirst)
  return (
    <div className="tile p-2 pl-3">
      <div className="flex items-center gap-2">
        <button aria-expanded={open} className="flex min-h-13 min-w-0 flex-1 items-center gap-3 text-left leading-tight" onClick={() => setOpen(!open)}>
          <Icon name={icon} className="size-7 shrink-0 text-gold max-[350px]:hidden" />
          <span className="min-w-0 flex-1"><span className="block text-lg leading-tight font-extrabold">{title}</span><span className="block text-sm text-soft">{sub}</span></span>
          <Icon name="down" className={`size-4 shrink-0 text-soft transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
        {action}
      </div>
      {open && <div className="pt-1 pr-1 pb-1 text-sm leading-snug text-soft">{children}</div>}
    </div>
  )
}

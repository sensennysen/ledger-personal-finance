import type { CSSProperties, ReactNode } from 'react'
import {
  Briefcase,
  Building2,
  Car,
  Gamepad2,
  Gift,
  GraduationCap,
  HeartPulse,
  House,
  Laptop,
  LifeBuoy,
  Plane,
  Plug,
  ShoppingBag,
  ShoppingCart,
  Tag,
  Target,
  TrendingUp,
  Utensils,
  type LucideIcon,
} from 'lucide-react'
import { categoryGlyph, type CategoryGlyph } from '@/lib/categoryGlyph'
import { cn } from '@/lib/utils'

const GLYPHS: Record<CategoryGlyph, LucideIcon> = {
  utensils: Utensils,
  cart: ShoppingCart,
  house: House,
  car: Car,
  health: HeartPulse,
  gamepad: Gamepad2,
  bag: ShoppingBag,
  plug: Plug,
  education: GraduationCap,
  plane: Plane,
  briefcase: Briefcase,
  laptop: Laptop,
  trend: TrendingUp,
  building: Building2,
  gift: Gift,
  target: Target,
  lifebuoy: LifeBuoy,
}

// A category's icon in one fixed 20px box, so every list lines up (LED-336). The seeded emoji are drawn as
// line icons (LED-364); an emoji the user picked is shown as it is.
export function CategoryIcon({ icon, fallback, className }: { icon?: string | null; fallback?: ReactNode; className?: string }) {
  const glyph = categoryGlyph(icon)
  const Glyph = glyph ? GLYPHS[glyph] : null
  return (
    <span aria-hidden="true" className={cn('inline-flex size-5 shrink-0 items-center justify-center text-sm leading-none text-ink-2', className)}>
      {Glyph ? <Glyph className="size-4" /> : icon || fallback || <Tag className="size-4" />}
    </span>
  )
}

/** Icon and name together, for select values and options. */
export function CategoryLabel({ icon, name, className }: { icon?: string | null; name: string; className?: string }) {
  return (
    <span className={cn('inline-flex min-w-0 items-center gap-2', className)}>
      <CategoryIcon icon={icon} />
      <span className="truncate">{name}</span>
    </span>
  )
}

/** The 32px tile an icon sits in beside a row's name: neutral, or an account's own `color`. */
export function IconTile({ children, className, color }: { children: ReactNode; className?: string; color?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn('inline-flex size-8 shrink-0 items-center justify-center rounded-sm [&_svg]:size-4', color ? 'account-tile' : 'bg-muted text-ink-2', className)}
      style={color ? { '--account': color } as CSSProperties : undefined}
    >
      {children}
    </span>
  )
}

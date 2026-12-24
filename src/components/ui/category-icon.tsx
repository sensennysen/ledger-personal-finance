import type { CSSProperties, ReactNode } from 'react'
import {
  Baby, Banknote, Beer, Bike, BookOpen, Briefcase, Building2, Bus, CakeSlice, CalendarDays, Car, Clapperboard,
  Coffee, CreditCard, Droplet, Dumbbell, Flame, Fuel, Gamepad2, Gift, GraduationCap, HandCoins, HandHeart, Heart,
  HeartPulse, House, Landmark, Laptop, Leaf, LifeBuoy, Music, Package, Palette, PawPrint, PiggyBank, Plane, Plug,
  ReceiptText, Repeat, Scissors, Shield, Shirt, ShoppingBag, ShoppingCart, Smartphone, Smile, Sofa, Star, Tag,
  Target, TrendingUp, Users, Utensils, WashingMachine, Wifi, Wrench, type LucideIcon,
} from 'lucide-react'
import { categoryGlyph, type CategoryGlyph } from '@/lib/categoryGlyph'
import { cn } from '@/lib/utils'

const GLYPHS: Record<CategoryGlyph, LucideIcon> = {
  tag: Tag, cart: ShoppingCart, utensils: Utensils, coffee: Coffee, beer: Beer, cake: CakeSlice, bag: ShoppingBag,
  shirt: Shirt, house: House, sofa: Sofa, wrench: Wrench, washer: WashingMachine, plug: Plug, droplet: Droplet,
  flame: Flame, wifi: Wifi, phone: Smartphone, car: Car, fuel: Fuel, bus: Bus, bike: Bike, plane: Plane,
  health: HeartPulse, dumbbell: Dumbbell, scissors: Scissors, baby: Baby, users: Users, heart: Heart, paw: PawPrint,
  gift: Gift, giving: HandHeart, education: GraduationCap, book: BookOpen, gamepad: Gamepad2, film: Clapperboard,
  music: Music, palette: Palette, repeat: Repeat, receipt: ReceiptText, calendar: CalendarDays, card: CreditCard,
  banknote: Banknote, loan: HandCoins, piggy: PiggyBank, bank: Landmark, shield: Shield, briefcase: Briefcase,
  laptop: Laptop, trend: TrendingUp, building: Building2, package: Package, leaf: Leaf, star: Star, smile: Smile,
  target: Target, lifebuoy: LifeBuoy,
}

// A category's icon in one fixed 20px box, so every list lines up (LED-336). Every saved emoji
// is drawn as a line icon in the text's color, never as the emoji itself (LED-391).
export function CategoryIcon({ icon, fallback, className }: { icon?: string | null; fallback?: ReactNode; className?: string }) {
  const glyph = categoryGlyph(icon)
  const Glyph = glyph ? GLYPHS[glyph] : null
  return (
    <span aria-hidden="true" className={cn('inline-flex size-5 shrink-0 items-center justify-center text-ink-2', className)}>
      {Glyph ? <Glyph className="size-4" /> : fallback || <Tag className="size-4" />}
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

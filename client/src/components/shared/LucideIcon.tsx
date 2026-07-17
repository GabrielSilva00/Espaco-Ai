import {
  Accessibility,
  Baby,
  Briefcase,
  Cake,
  Camera,
  Car,
  Circle,
  CookingPot,
  Crown,
  Drama,
  Flame,
  GraduationCap,
  Heart,
  type LucideIcon as LucideIconType,
  type LucideProps,
  Music,
  Music2,
  PartyPopper,
  Presentation,
  Snowflake,
  Sparkles,
  Users,
  Waves,
  Wifi,
  Zap,
} from 'lucide-react'

/** Registro explícito (preserva tree-shaking) dos ícones referenciados por nome. */
const registry: Record<string, LucideIconType> = {
  Accessibility,
  Baby,
  Briefcase,
  Cake,
  Camera,
  Car,
  CookingPot,
  Crown,
  Drama,
  Flame,
  GraduationCap,
  Heart,
  Music,
  Music2,
  PartyPopper,
  Presentation,
  Snowflake,
  Sparkles,
  Users,
  Waves,
  Wifi,
  Zap,
}

interface LucideIconProps extends LucideProps {
  /** Nome PascalCase do ícone (ver utils/constants). */
  name: string
}

export function LucideIcon({ name, ...props }: LucideIconProps) {
  const Icon = registry[name] ?? Circle
  return <Icon {...props} />
}

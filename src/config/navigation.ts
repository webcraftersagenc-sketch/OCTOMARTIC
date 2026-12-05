import {
  ArrowUpDown,
  Boxes,
  Calculator,
  CirclePlay,
  ClipboardList,
  House,
  MapPinned,
  Plug,
  Settings,
  Sparkles,
  Truck,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { Messages } from '@/i18n/locales/ar';

export interface NavItem {
  to: string;
  labelKey: `nav.${keyof Messages['nav']}`;
  icon: LucideIcon;
}

export const APP_NAV: readonly NavItem[] = [
  { to: '/app', labelKey: 'nav.dashboard', icon: House },
  { to: '/app/orders', labelKey: 'nav.orders', icon: ClipboardList },
  { to: '/app/tracking', labelKey: 'nav.tracking', icon: MapPinned },
  { to: '/app/validation', labelKey: 'nav.validation', icon: ArrowUpDown },
  { to: '/app/stock', labelKey: 'nav.stock', icon: Boxes },
  { to: '/app/delivery', labelKey: 'nav.delivery', icon: Truck },
  { to: '/app/sales-channels', labelKey: 'nav.salesChannels', icon: Plug },
  { to: '/app/finances', labelKey: 'nav.finances', icon: Calculator },
  { to: '/app/team', labelKey: 'nav.team', icon: Users },
  { to: '/app/settings', labelKey: 'nav.settings', icon: Settings },
  { to: '/app/tutorials', labelKey: 'nav.tutorials', icon: CirclePlay },
  { to: '/app/ai', labelKey: 'nav.ai', icon: Sparkles },
];

import React from 'react';
import {
  Accessibility,
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowLeftRight,
  BadgeCheck,
  Ban,
  Banknote,
  BedDouble,
  BellRing,
  BotMessageSquare,
  Building2,
  CalendarRange,
  Camera,
  Cctv,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  CircleParking,
  ClipboardCheck,
  Clock3,
  Cloud,
  Compass,
  ConciergeBell,
  Copy,
  CreditCard,
  Download,
  Droplets,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Flame,
  Hotel,
  Hourglass,
  IdCard,
  KeyRound,
  Landmark,
  Layers,
  LayoutGrid,
  ListPlus,
  Lock,
  LockOpen,
  LogOut,
  Map as MapIcon,
  Maximize2,
  Menu,
  MessageSquarePlus,
  MessageSquareText,
  MoonStar,
  MoreHorizontal,
  Nfc,
  PawPrint,
  Phone,
  Plane,
  PlaneLanding,
  Plus,
  Printer,
  QrCode,
  ReceiptText,
  RefreshCw,
  Rocket,
  Scale,
  Search,
  Send,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Smartphone,
  Snowflake,
  Sparkles,
  SprayCan,
  Square,
  StopCircle,
  Sun,
  Trees,
  TrendingUp,
  Tv,
  Upload,
  Wallet,
  WashingMachine,
  Waves,
  Wifi,
  Wrench,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react';

const ICON_REGISTRY: Record<string, LucideIcon> = {
  ac_unit: Snowflake,
  accessible: Accessibility,
  account_balance_wallet: Wallet,
  add: Plus,
  add_card: CreditCard,
  add_comment: MessageSquarePlus,
  analytics: TrendingUp,
  apartment: Building2,
  arrow_back: ArrowLeft,
  auto_awesome: Sparkles,
  badge: IdCard,
  balance: Scale,
  block: Ban,
  bolt: Zap,
  build: Wrench,
  calendar_month: CalendarRange,
  call: Phone,
  chat_bubble_outline: MessageSquareText,
  check: Check,
  check_circle: CheckCircle2,
  chevron_left: ChevronLeft,
  chevron_right: ChevronRight,
  cleaning_services: SprayCan,
  close: X,
  cloud_sync: Cloud,
  concierge: BellRing,
  content_copy: Copy,
  credit_card: CreditCard,
  credit_score: BadgeCheck,
  desk: ConciergeBell,
  download: Download,
  error_outline: AlertCircle,
  fact_check: ClipboardCheck,
  fire_extinguisher: Flame,
  flight: Plane,
  flight_land: PlaneLanding,
  grid_view: LayoutGrid,
  hotel: Hotel,
  hourglass_top: Hourglass,
  key: KeyRound,
  king_bed: BedDouble,
  landscape: Compass,
  layers: Layers,
  local_laundry_service: WashingMachine,
  local_parking: CircleParking,
  lock: Lock,
  lock_open: LockOpen,
  logout: LogOut,
  map: MapIcon,
  menu: Menu,
  mop: Droplets,
  more_horiz: MoreHorizontal,
  museum: Landmark,
  nfc: Nfc,
  nights_stay: MoonStar,
  open_in_full: Maximize2,
  park: Trees,
  payments: Banknote,
  pending: Clock3,
  pets: PawPrint,
  photo_camera: Camera,
  point_of_sale: Landmark,
  pool: Waves,
  print: Printer,
  qr_code_scanner: QrCode,
  receipt_long: ReceiptText,
  rocket_launch: Rocket,
  rule: SlidersHorizontal,
  schedule: Clock3,
  search: Search,
  send: Send,
  shopping_bag: ShoppingBag,
  smartphone: Smartphone,
  stop: Square,
  stop_circle: StopCircle,
  summarize: FileSpreadsheet,
  swap_horiz: ArrowLeftRight,
  list_alt: ListPlus,
  upload: Upload,
  visibility: Eye,
  visibility_off: EyeOff,
  sync: RefreshCw,
  task_alt: CircleCheck,
  tv: Tv,
  verified: BadgeCheck,
  verified_user: ShieldCheck,
  videocam: Cctv,
  voice_chat: BotMessageSquare,
  warning: AlertTriangle,
  wb_sunny: Sun,
  wifi: Wifi,
};

export interface AppIconProps {
  name: string;
  size?: number;
  strokeWidth?: number;
  className?: string;
  duotone?: boolean;
  ariaLabel?: string;
}

export const AppIcon: React.FC<AppIconProps> = ({
  name,
  size = 18,
  strokeWidth = 1.9,
  className = '',
  duotone = false,
  ariaLabel,
}) => {
  const IconComponent = ICON_REGISTRY[name] || Sparkles;
  return (
    <IconComponent
      size={size}
      strokeWidth={strokeWidth}
      aria-hidden={ariaLabel ? undefined : true}
      aria-label={ariaLabel}
      className={`shrink-0 ${duotone ? 'fill-current/12' : ''} ${className}`.trim()}
    />
  );
};

export type IconBadgeTone = 'crimson' | 'emerald' | 'navy' | 'amber' | 'violet' | 'neutral' | 'glass';

const TONE_CLASSES: Record<IconBadgeTone, string> = {
  crimson: 'bg-light-surface-variant text-light-primary border-light-primary/15',
  emerald: 'bg-light-secondary-container text-light-secondary border-light-secondary/15',
  navy: 'bg-light-tertiary-container text-light-tertiary border-light-tertiary/15',
  amber: 'bg-status-cleaning-bg text-status-cleaning border-status-cleaning/15',
  violet: 'bg-status-maint-bg text-status-maint border-status-maint/15',
  neutral: 'bg-light-surface-container text-light-on-surface-variant border-light-outline-variant',
  glass: 'bg-white/15 text-white border-white/25 backdrop-blur-xs',
};

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', { box: string; icon: number }> = {
  sm: { box: 'w-7 h-7 rounded-md', icon: 15 },
  md: { box: 'w-8 h-8 rounded-md', icon: 17 },
  lg: { box: 'w-10 h-10 rounded-lg', icon: 20 },
};

export const IconBadge: React.FC<{
  name: string;
  tone?: IconBadgeTone;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}> = ({ name, tone = 'crimson', size = 'md', className = '' }) => {
  const { box, icon } = SIZE_CLASSES[size];
  return (
    <span
      className={`inline-flex items-center justify-center border shrink-0 transition-colors duration-state-change ${box} ${TONE_CLASSES[tone]} ${className}`.trim()}
      aria-hidden="true"
    >
      <AppIcon name={name} size={icon} strokeWidth={2} duotone />
    </span>
  );
};

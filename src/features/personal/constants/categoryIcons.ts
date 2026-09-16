/**
 * Category Icon Registry
 *
 * Maps human-readable icon names (stored in mock/local/DB data) to Lucide
 * icon components for rendering. The DB `categories.icon` column stores the
 * string name; the mock API layer resolves it to a component via this map.
 *
 * @module features/personal/constants/categoryIcons
 */

import { LucideIcon } from 'lucide-react-native';
import {
  Utensils,
  ShoppingCart,
  Pizza,
  Coffee,
  Salad,
  Car,
  Fuel,
  Bus,
  Bike,
  ShoppingBag,
  Shirt,
  Monitor,
  Sofa,
  CreditCard,
  Zap,
  Droplets,
  Wifi,
  Home,
  Heart,
  Stethoscope,
  Pill,
  Dumbbell,
  Clapperboard,
  Gamepad2,
  Music,
  GraduationCap,
  BookOpen,
  Plane,
  Hotel,
  Leaf,
  Briefcase,
  DollarSign,
  TrendingUp,
  Gift,
  MoreHorizontal,
  Smartphone,
  Landmark,
  Wallet,
  Tv,
  Repeat,
  PiggyBank,
  Banknote,
  HeartPulse,
  FlaskConical,
  School,
  Palette,
  Camera,
  Wrench,
  Hammer,
  TreePine,
  Beer,
  Cake,
  IceCream,
  Tent,
  Luggage,
  Compass,
  TrainFront,
  Truck,
  LifeBuoy,
  Umbrella,
  Sun,
  Flower2,
} from 'lucide-react-native';

/**
 * Full name → component registry. Used by the mock API to resolve a stored
 * icon name into a renderable lucide component.
 */
export const CATEGORY_ICON_COMPONENTS: Record<string, LucideIcon> = {
  utensils: Utensils,
  'shopping-cart': ShoppingCart,
  pizza: Pizza,
  coffee: Coffee,
  salad: Salad,
  car: Car,
  fuel: Fuel,
  bus: Bus,
  bike: Bike,
  'shopping-bag': ShoppingBag,
  shirt: Shirt,
  monitor: Monitor,
  sofa: Sofa,
  'credit-card': CreditCard,
  zap: Zap,
  droplets: Droplets,
  wifi: Wifi,
  home: Home,
  heart: Heart,
  stethoscope: Stethoscope,
  pill: Pill,
  dumbbell: Dumbbell,
  clapperboard: Clapperboard,
  'gamepad-2': Gamepad2,
  music: Music,
  'graduation-cap': GraduationCap,
  'book-open': BookOpen,
  plane: Plane,
  hotel: Hotel,
  leaf: Leaf,
  briefcase: Briefcase,
  'dollar-sign': DollarSign,
  'trending-up': TrendingUp,
  gift: Gift,
  'more-horizontal': MoreHorizontal,
  smartphone: Smartphone,
  landmark: Landmark,
  wallet: Wallet,
  tv: Tv,
  repeat: Repeat,
  'piggy-bank': PiggyBank,
  banknote: Banknote,
  'heart-pulse': HeartPulse,
  'flask-conical': FlaskConical,
  school: School,
  palette: Palette,
  camera: Camera,
  wrench: Wrench,
  hammer: Hammer,
  'tree-pine': TreePine,
  beer: Beer,
  cake: Cake,
  'ice-cream': IceCream,
  tent: Tent,
  luggage: Luggage,
  compass: Compass,
  'train-front': TrainFront,
  truck: Truck,
  'life-buoy': LifeBuoy,
  umbrella: Umbrella,
  sun: Sun,
  'flower-2': Flower2,
};

/**
 * Curated list of icon options for the category editor picker.
 */
export const CATEGORY_ICON_OPTIONS: { name: string; icon: LucideIcon }[] = [
  { name: 'utensils', icon: Utensils },
  { name: 'shopping-cart', icon: ShoppingCart },
  { name: 'pizza', icon: Pizza },
  { name: 'coffee', icon: Coffee },
  { name: 'salad', icon: Salad },
  { name: 'car', icon: Car },
  { name: 'fuel', icon: Fuel },
  { name: 'bus', icon: Bus },
  { name: 'bike', icon: Bike },
  { name: 'shopping-bag', icon: ShoppingBag },
  { name: 'shirt', icon: Shirt },
  { name: 'monitor', icon: Monitor },
  { name: 'sofa', icon: Sofa },
  { name: 'credit-card', icon: CreditCard },
  { name: 'zap', icon: Zap },
  { name: 'droplets', icon: Droplets },
  { name: 'wifi', icon: Wifi },
  { name: 'home', icon: Home },
  { name: 'heart', icon: Heart },
  { name: 'stethoscope', icon: Stethoscope },
  { name: 'pill', icon: Pill },
  { name: 'dumbbell', icon: Dumbbell },
  { name: 'clapperboard', icon: Clapperboard },
  { name: 'gamepad-2', icon: Gamepad2 },
  { name: 'music', icon: Music },
  { name: 'graduation-cap', icon: GraduationCap },
  { name: 'book-open', icon: BookOpen },
  { name: 'plane', icon: Plane },
  { name: 'hotel', icon: Hotel },
  { name: 'leaf', icon: Leaf },
  { name: 'briefcase', icon: Briefcase },
  { name: 'dollar-sign', icon: DollarSign },
  { name: 'trending-up', icon: TrendingUp },
  { name: 'gift', icon: Gift },
  { name: 'smartphone', icon: Smartphone },
  { name: 'landmark', icon: Landmark },
  { name: 'wallet', icon: Wallet },
  { name: 'tv', icon: Tv },
  { name: 'repeat', icon: Repeat },
  { name: 'piggy-bank', icon: PiggyBank },
  { name: 'banknote', icon: Banknote },
  { name: 'heart-pulse', icon: HeartPulse },
  { name: 'flask-conical', icon: FlaskConical },
  { name: 'school', icon: School },
  { name: 'palette', icon: Palette },
  { name: 'camera', icon: Camera },
  { name: 'wrench', icon: Wrench },
  { name: 'hammer', icon: Hammer },
  { name: 'tree-pine', icon: TreePine },
  { name: 'beer', icon: Beer },
  { name: 'cake', icon: Cake },
  { name: 'ice-cream', icon: IceCream },
  { name: 'tent', icon: Tent },
  { name: 'luggage', icon: Luggage },
  { name: 'compass', icon: Compass },
  { name: 'train-front', icon: TrainFront },
  { name: 'truck', icon: Truck },
  { name: 'life-buoy', icon: LifeBuoy },
  { name: 'umbrella', icon: Umbrella },
  { name: 'sun', icon: Sun },
  { name: 'flower-2', icon: Flower2 },
  { name: 'more-horizontal', icon: MoreHorizontal },
];

/**
 * Default icon assigned when a category has no icon.
 */
export const DEFAULT_CATEGORY_ICON = 'more-horizontal';

/**
 * Resolve an icon name to a lucide component (fallback to default).
 */
export function resolveCategoryIcon(name?: string | null): LucideIcon {
  if (!name) return MoreHorizontal;
  return CATEGORY_ICON_COMPONENTS[name] ?? MoreHorizontal;
}

/**
 * Reverse-lookup: resolve a lucide component (e.g. from mock store state) back
 * to its registry name. Falls back to the default icon name.
 */
export function resolveIconName(icon?: LucideIcon | null): string {
  if (!icon) return DEFAULT_CATEGORY_ICON;
  const entry = Object.entries(CATEGORY_ICON_COMPONENTS).find(
    ([, component]) => component === icon
  );
  return entry?.[0] ?? DEFAULT_CATEGORY_ICON;
}
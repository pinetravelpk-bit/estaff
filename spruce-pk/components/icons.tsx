import {
  AirVent, ArrowRight, BedDouble, BookOpen, BrickWall, Building2, Calculator, Coins,
  DraftingCompass, Expand, HardHat, House, Image as ImageIcon, Laptop, Layers, MapPin,
  MessageSquareMore, Plane, ShoppingBag, ShoppingCart, Scale, Smartphone, Sofa, SolarPanel,
  Store, Tag, Users, Wrench, Plus, Briefcase, Megaphone, Handshake, Newspaper, type LucideIcon,
} from 'lucide-react';
import type { SVGProps } from 'react';

/** Outlined medical cross, matching the line icons used across the design. */
export function MedicalCross(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z" />
    </svg>
  );
}

/** Crossed wrench and screwdriver, as drawn on the Services tiles. */
export function Tools(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.1-3.1a5 5 0 0 1-6.6 6.6L7.4 19.6a2.1 2.1 0 0 1-3-3l6.8-6.8a5 5 0 0 1 6.6-6.6z" />
      <path d="m3.5 3.5 3 1 1 3 5 5" />
      <path d="m15 15 5.2 5.2a1.4 1.4 0 0 1-2 2L13 17" />
    </svg>
  );
}

const registry = {
  ac: AirVent, arrow: ArrowRight, bed: BedDouble, book: BookOpen, bricks: BrickWall,
  building: Building2, calculator: Calculator, coins: Coins, compass: DraftingCompass,
  expand: Expand, hardhat: HardHat, house: House, image: ImageIcon, laptop: Laptop,
  layers: Layers, pin: MapPin, chat: MessageSquareMore, plane: Plane, bag: ShoppingBag,
  cart: ShoppingCart, scale: Scale, phone: Smartphone, sofa: Sofa, solar: SolarPanel,
  store: Store, tag: Tag, users: Users, wrench: Wrench, plus: Plus, briefcase: Briefcase,
  megaphone: Megaphone, handshake: Handshake, news: Newspaper,
} satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof registry | 'medical' | 'tools';

export function Icon({ name, size = 24, strokeWidth = 2, className }: { name: IconName; size?: number; strokeWidth?: number; className?: string }) {
  if (name === 'medical') return <MedicalCross width={size} height={size} strokeWidth={strokeWidth} className={className} />;
  if (name === 'tools') return <Tools width={size} height={size} strokeWidth={strokeWidth} className={className} />;
  const C = registry[name];
  return <C size={size} strokeWidth={strokeWidth} className={className} aria-hidden="true" />;
}

const social = {
  facebook: 'M15 8h2.5V4.5H15A4.5 4.5 0 0 0 10.5 9v2H8v3.5h2.5V21H14v-6.5h2.6l.6-3.5H14V9a1 1 0 0 1 1-1z',
  linkedin: 'M6.5 9H3.5v11h3zM5 4a1.75 1.75 0 1 0 0 3.5A1.75 1.75 0 0 0 5 4zm5 5v11h3v-6c0-1.7 1-2.6 2.2-2.6s1.8.8 1.8 2.6v6h3v-6.7c0-3-1.6-4.6-3.9-4.6-1.4 0-2.4.6-3.1 1.6V9z',
};

export function SocialIcon({ name, size = 18 }: { name: 'facebook' | 'instagram' | 'linkedin' | 'youtube'; size?: number }) {
  const common = { width: size, height: size, viewBox: '0 0 24 24', 'aria-hidden': true } as const;
  if (name === 'instagram')
    return (
      <svg {...common} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
        <circle cx="12" cy="12" r="3.8" />
        <circle cx="17" cy="7" r="0.6" fill="currentColor" />
      </svg>
    );
  if (name === 'youtube')
    return (
      <svg {...common} fill="currentColor">
        <path d="M21.6 7.2a2.5 2.5 0 0 0-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4A2.5 2.5 0 0 0 2.4 7.2 26 26 0 0 0 2 12a26 26 0 0 0 .4 4.8 2.5 2.5 0 0 0 1.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4a2.5 2.5 0 0 0 1.8-1.8A26 26 0 0 0 22 12a26 26 0 0 0-.4-4.8zM10 15V9l5.2 3z" />
      </svg>
    );
  return (
    <svg {...common} fill="currentColor">
      <path d={social[name]} />
    </svg>
  );
}

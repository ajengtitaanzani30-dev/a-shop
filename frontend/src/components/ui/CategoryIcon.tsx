import React from 'react';
import {
  Droplets,
  Footprints,
  Home,
  Laptop,
  Palette,
  Shirt,
  Sparkles,
  Tag,
  UtensilsCrossed,
} from 'lucide-react';

export function CategoryIcon({
  iconName,
  className = 'w-5 h-5',
}: {
  iconName?: string | null;
  className?: string;
}) {
  switch (iconName) {
    case 'Shirt':
      return <Shirt className={className} />;
    case 'Footprints':
      return <Footprints className={className} />;
    case 'Sparkles':
      return <Sparkles className={className} />;
    case 'Droplets':
      return <Droplets className={className} />;
    case 'Palette':
      return <Palette className={className} />;
    case 'Home':
      return <Home className={className} />;
    case 'UtensilsCrossed':
      return <UtensilsCrossed className={className} />;
    case 'Laptop':
      return <Laptop className={className} />;
    default:
      return <Tag className={className} />;
  }
}

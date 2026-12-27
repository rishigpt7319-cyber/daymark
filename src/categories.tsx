import { Car, Coffee, Cigarette, Fuel, ShoppingBag } from 'lucide-react';
import type { ReactNode } from 'react';

export const CATEGORIES = ['Cig', 'Petrol', 'Snacks', 'Household', 'Others'] as const;
export type Category = (typeof CATEGORIES)[number];

export const toCategory = (label: string): Category => {
  const l = label.toLowerCase();
  if (l.startsWith('cig')) return 'Cig';
  if (l.startsWith('petrol')) return 'Petrol';
  if (l.startsWith('snack')) return 'Snacks';
  if (l.startsWith('household')) return 'Household';
  return 'Others';
};

export const CATEGORY_ICON: Record<Category, ReactNode> = {
  Cig: <Cigarette size={14} />,
  Petrol: <Fuel size={14} />,
  Snacks: <Coffee size={14} />,
  Household: <ShoppingBag size={14} />,
  Others: <Car size={14} />,
};

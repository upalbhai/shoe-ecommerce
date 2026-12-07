import type { ProductBadge } from '../lib/pricing';

export interface ColorPreset {
  name: string;
  hex: string;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  description?: string | null;
  sortOrder: number;
}

export interface Product {
  id: string;
  slug: string;
  sku: string;
  shortCode: string;
  name: string;
  subtitle: string;
  category: string;
  pricePaise: number;
  compareAtPricePaise?: number | null;
  discountPercent?: number;
  badge?: ProductBadge | null;
  modelUrl: string;
  fallbackImage?: string;
  galleryImages?: string[];
  material?: string;
  weightGrams?: number;
  gender?: string;
  sizes: string[];
  sizeStock: Record<string, number>;
  stockQuantity: number;
  presets: ColorPreset[];
  featured: boolean;
  inStock: boolean;
}

export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'cat-training', slug: 'training', name: 'Training', description: 'Built for gym and street grip', sortOrder: 1 },
  { id: 'cat-running', slug: 'running', name: 'Running', description: 'Responsive everyday cushioning', sortOrder: 2 },
  { id: 'cat-lifestyle', slug: 'lifestyle', name: 'Lifestyle', description: 'Clean silhouettes for daily wear', sortOrder: 3 },
];

export const MOCK_PRODUCTS: Product[] = [
  {
    id: 'kix-trainer-01',
    slug: 'kix-trainer',
    sku: 'VECTR-TR01',
    shortCode: 'TR01',
    name: 'VECTR TRAINER 01',
    subtitle: 'Lightweight street trainer with sculpted sole',
    category: 'Training',
    pricePaise: 799900,
    compareAtPricePaise: 949900,
    discountPercent: 16,
    badge: 'Sale',
    modelUrl: '/models/kix-trainer.glb',
    fallbackImage: '/images/kix-trainer.jpg',
    sizes: ['UK 6', 'UK 7', 'UK 8', 'UK 9', 'UK 10', 'UK 11'],
    sizeStock: { 'UK 6': 5, 'UK 7': 8, 'UK 8': 10, 'UK 9': 8, 'UK 10': 6, 'UK 11': 4 },
    stockQuantity: 41,
    presets: [
      { name: 'Original', hex: '#FFFFFF' },
      { name: 'Crimson', hex: '#8B1D1D' },
      { name: 'Charcoal', hex: '#505050' },
      { name: 'Slate', hex: '#A9A9A9' },
    ],
    featured: true,
    inStock: true,
  },
  {
    id: 'kix-trainer-pro',
    slug: 'kix-trainer-pro',
    sku: 'VECTR-TP02',
    shortCode: 'TP02',
    name: 'VECTR TRAINER PRO',
    subtitle: 'High-contrast knit upper for everyday speed',
    category: 'Running',
    pricePaise: 949900,
    compareAtPricePaise: null,
    discountPercent: 0,
    badge: 'Trending',
    modelUrl: '/models/kix-trainer.glb',
    fallbackImage: '/images/kix-trainer.jpg',
    sizes: ['UK 7', 'UK 8', 'UK 9', 'UK 10', 'UK 11'],
    sizeStock: { 'UK 7': 6, 'UK 8': 9, 'UK 9': 7, 'UK 10': 5, 'UK 11': 3 },
    stockQuantity: 30,
    presets: [
      { name: 'Original', hex: '#FFFFFF' },
      { name: 'Blood Red', hex: '#8B1D1D' },
      { name: 'Stealth', hex: '#383838' },
      { name: 'Sand', hex: '#D6CFC7' },
    ],
    featured: true,
    inStock: true,
  },
  {
    id: 'kix-runner-01',
    slug: 'kix-runner',
    sku: 'VECTR-RN01',
    shortCode: 'RN01',
    name: 'VECTR RUNNER 01',
    subtitle: 'Dual-pair low-poly studio edition',
    category: 'Lifestyle',
    pricePaise: 649900,
    compareAtPricePaise: 749900,
    discountPercent: 13,
    badge: 'Sale',
    modelUrl: '/models/kix-runner.glb',
    fallbackImage: '/images/kix-trainer.jpg',
    sizes: ['UK 6', 'UK 7', 'UK 8', 'UK 9', 'UK 10'],
    sizeStock: { 'UK 6': 4, 'UK 7': 7, 'UK 8': 8, 'UK 9': 5, 'UK 10': 4 },
    stockQuantity: 28,
    presets: [
      { name: 'Original', hex: '#FFFFFF' },
      { name: 'Crimson', hex: '#8B1D1D' },
      { name: 'Charcoal', hex: '#303030' },
      { name: 'Chalk', hex: '#F5F5F5' },
      { name: 'Slate', hex: '#A9A9A9' },
    ],
    featured: false,
    inStock: true,
  },
  {
    id: 'kix-court-01',
    slug: 'kix-court',
    sku: 'VECTR-CT01',
    shortCode: 'CT01',
    name: 'VECTR COURT 01',
    subtitle: 'Clean court silhouette built for custom colorways',
    category: 'Lifestyle',
    pricePaise: 849900,
    compareAtPricePaise: null,
    discountPercent: 0,
    badge: 'New',
    modelUrl: '/models/kix-trainer.glb',
    fallbackImage: '/images/kix-trainer.jpg',
    sizes: ['UK 6', 'UK 7', 'UK 8', 'UK 9', 'UK 10', 'UK 11'],
    sizeStock: { 'UK 6': 4, 'UK 7': 6, 'UK 8': 9, 'UK 9': 6, 'UK 10': 5, 'UK 11': 2 },
    stockQuantity: 32,
    presets: [
      { name: 'Original', hex: '#FFFFFF' },
      { name: 'Crimson', hex: '#8B1D1D' },
      { name: 'Ash', hex: '#888888' },
      { name: 'Obsidian', hex: '#303030' },
    ],
    featured: true,
    inStock: true,
  },
];

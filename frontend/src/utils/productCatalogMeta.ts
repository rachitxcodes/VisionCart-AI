import { Product } from '../types';

export interface ProductCatalogMeta {
  brand: string;
  packSize: string;
  context: string;
  dietary: 'veg' | 'care';
  imageUrl: string;
  fallbackImageUrl: string;
}

const SKU_PHOTO_PATHS: Record<string, string> = {
  amul_butter: '/products/amul_butter.jpg',
  britannia_cake_gobbles_choco: '/products/britannia_cake_gobbles_choco.jpg',
  cadbury_dairy_milk: '/products/cadbury_dairy_milk.jpg',
  coca_cola_can: '/products/coca_cola_can.jpg',
  diet_coke_can: '/products/diet_coke_can.jpg',
  everyuth_walnut_scrub: '/products/everyuth_walnut_scrub.jpg',
  fun_flips_masala: '/products/fun_flips_masala.jpg',
  hide_n_seek: '/products/hide_n_seek.jpg',
  jim_jam: '/products/jim_jam.jpg',
  knorr_hot_sour: '/products/knorr_hot_sour.jpg',
  maggie: '/products/maggie.jpg',
  munch_max: '/products/munch_max.jpg',
  nestle_kit_kat: '/products/nestle_kit_kat.jpg',
  nestle_milkybar: '/products/nestle_milkybar.jpg',
  parachute_coconut_oil: '/products/parachute_coconut_oil.jpg',
  parle_g_gold: '/products/parle_g_gold.jpg',
  parle_happy_happy: '/products/parle_happy_happy.jpg',
  rin_bar: '/products/rin_bar.jpg',
};

interface SkuVisualSpec {
  brand: string;
  packSize: string;
  context: string;
  dietary: 'veg' | 'care';
  shape: 'pouch' | 'can' | 'bar' | 'box' | 'bottle' | 'tube';
  primary: string;
  secondary: string;
  accent: string;
  textColor?: string;
  labelTop: string;
  labelMain: string;
  labelSub: string;
}

function buildProductSvgDataUrl(spec: SkuVisualSpec): string {
  const tc = spec.textColor || '#ffffff';
  let bodySvg = '';

  if (spec.shape === 'can') {
    bodySvg = `
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="${spec.secondary}"/>
          <stop offset="35%" stop-color="${spec.primary}"/>
          <stop offset="70%" stop-color="${spec.primary}"/>
          <stop offset="100%" stop-color="${spec.secondary}"/>
        </linearGradient>
      </defs>
      <rect x="44" y="24" width="72" height="112" rx="14" fill="url(#g)" stroke="rgba(255,255,255,0.28)" stroke-width="1.5"/>
      <ellipse cx="80" cy="26" rx="34" ry="6" fill="#d4d4d8"/>
      <ellipse cx="80" cy="25" rx="26" ry="3.5" fill="#9ca3af"/>
      <path d="M44 58 Q80 48 116 58 L116 98 Q80 108 44 98 Z" fill="${spec.accent}" opacity="0.92"/>
      <text x="80" y="75" text-anchor="middle" font-family="Arial,sans-serif" font-weight="800" font-size="13" fill="${tc}">${spec.labelMain}</text>
      <text x="80" y="90" text-anchor="middle" font-family="Arial,sans-serif" font-weight="600" font-size="8.5" fill="${tc}" opacity="0.9">${spec.labelSub}</text>
      <text x="80" y="122" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="8" fill="${tc}" opacity="0.85">${spec.packSize}</text>
    `;
  } else if (spec.shape === 'bottle') {
    bodySvg = `
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="${spec.secondary}"/>
          <stop offset="45%" stop-color="${spec.primary}"/>
          <stop offset="100%" stop-color="${spec.secondary}"/>
        </linearGradient>
      </defs>
      <rect x="67" y="16" width="26" height="14" rx="4" fill="${spec.accent}"/>
      <path d="M65 30 L95 30 L108 52 L108 134 Q108 142 100 142 L60 142 Q52 142 52 134 L52 52 Z" fill="url(#g)" stroke="rgba(255,255,255,0.25)" stroke-width="1.5"/>
      <rect x="56" y="64" width="48" height="52" rx="7" fill="${spec.accent}" opacity="0.95"/>
      <text x="80" y="82" text-anchor="middle" font-family="Arial,sans-serif" font-weight="800" font-size="10" fill="${tc}">${spec.labelTop}</text>
      <text x="80" y="96" text-anchor="middle" font-family="Arial,sans-serif" font-weight="800" font-size="11" fill="${tc}">${spec.labelMain}</text>
      <text x="80" y="109" text-anchor="middle" font-family="Arial,sans-serif" font-weight="600" font-size="7.5" fill="${tc}" opacity="0.9">${spec.labelSub}</text>
    `;
  } else if (spec.shape === 'tube') {
    bodySvg = `
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${spec.primary}"/>
          <stop offset="100%" stop-color="${spec.secondary}"/>
        </linearGradient>
      </defs>
      <path d="M48 22 L112 22 L100 122 L60 122 Z" fill="url(#g)" stroke="rgba(255,255,255,0.25)" stroke-width="1.5"/>
      <rect x="64" y="122" width="32" height="18" rx="4" fill="${spec.accent}"/>
      <rect x="55" y="42" width="50" height="54" rx="8" fill="rgba(255,255,255,0.16)"/>
      <text x="80" y="60" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="8.5" fill="${tc}">${spec.labelTop}</text>
      <text x="80" y="75" text-anchor="middle" font-family="Arial,sans-serif" font-weight="800" font-size="11" fill="${tc}">${spec.labelMain}</text>
      <text x="80" y="89" text-anchor="middle" font-family="Arial,sans-serif" font-weight="600" font-size="7.5" fill="${tc}" opacity="0.9">${spec.labelSub}</text>
    `;
  } else if (spec.shape === 'bar') {
    bodySvg = `
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${spec.primary}"/>
          <stop offset="100%" stop-color="${spec.secondary}"/>
        </linearGradient>
      </defs>
      <rect x="20" y="48" width="120" height="64" rx="10" fill="url(#g)" stroke="rgba(255,255,255,0.28)" stroke-width="1.5"/>
      <path d="M20 48 L28 56 L20 64 L28 72 L20 80 L28 88 L20 96 L28 104 L20 112" fill="none" stroke="rgba(255,255,255,0.28)" stroke-width="1.5"/>
      <path d="M140 48 L132 56 L140 64 L132 72 L140 80 L132 88 L140 96 L132 104 L140 112" fill="none" stroke="rgba(255,255,255,0.28)" stroke-width="1.5"/>
      <rect x="34" y="56" width="92" height="48" rx="6" fill="${spec.accent}" opacity="0.9"/>
      <text x="80" y="72" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="8" fill="${tc}" opacity="0.9">${spec.labelTop}</text>
      <text x="80" y="86" text-anchor="middle" font-family="Arial,sans-serif" font-weight="800" font-size="12" fill="${tc}">${spec.labelMain}</text>
      <text x="80" y="98" text-anchor="middle" font-family="Arial,sans-serif" font-weight="600" font-size="7.5" fill="${tc}" opacity="0.88">${spec.labelSub}</text>
    `;
  } else if (spec.shape === 'box') {
    bodySvg = `
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${spec.primary}"/>
          <stop offset="100%" stop-color="${spec.secondary}"/>
        </linearGradient>
      </defs>
      <rect x="26" y="34" width="108" height="92" rx="10" fill="url(#g)" stroke="rgba(255,255,255,0.28)" stroke-width="1.5"/>
      <rect x="26" y="34" width="108" height="22" rx="10" fill="${spec.accent}"/>
      <text x="80" y="49" text-anchor="middle" font-family="Arial,sans-serif" font-weight="800" font-size="9" fill="#ffffff">${spec.labelTop}</text>
      <rect x="38" y="64" width="84" height="48" rx="6" fill="rgba(255,255,255,0.16)"/>
      <text x="80" y="85" text-anchor="middle" font-family="Arial,sans-serif" font-weight="800" font-size="13" fill="${tc}">${spec.labelMain}</text>
      <text x="80" y="101" text-anchor="middle" font-family="Arial,sans-serif" font-weight="600" font-size="8" fill="${tc}" opacity="0.9">${spec.labelSub}</text>
    `;
  } else {
    // pouch
    bodySvg = `
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${spec.primary}"/>
          <stop offset="100%" stop-color="${spec.secondary}"/>
        </linearGradient>
      </defs>
      <rect x="34" y="20" width="92" height="120" rx="12" fill="url(#g)" stroke="rgba(255,255,255,0.28)" stroke-width="1.5"/>
      <rect x="34" y="20" width="92" height="12" rx="4" fill="rgba(0,0,0,0.2)"/>
      <rect x="34" y="128" width="92" height="12" rx="4" fill="rgba(0,0,0,0.2)"/>
      <rect x="44" y="44" width="72" height="66" rx="8" fill="${spec.accent}" opacity="0.92"/>
      <text x="80" y="62" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="8.5" fill="${tc}" opacity="0.95">${spec.labelTop}</text>
      <text x="80" y="80" text-anchor="middle" font-family="Arial,sans-serif" font-weight="800" font-size="12" fill="${tc}">${spec.labelMain}</text>
      <text x="80" y="96" text-anchor="middle" font-family="Arial,sans-serif" font-weight="600" font-size="7.5" fill="${tc}" opacity="0.9">${spec.labelSub}</text>
    `;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160">${bodySvg}</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const SKU_SPECS: Record<string, SkuVisualSpec> = {
  amul_butter: {
    brand: 'Amul',
    packSize: '100 g',
    context: 'Pasteurised salted table butter',
    dietary: 'veg',
    shape: 'box',
    primary: '#facc15',
    secondary: '#eab308',
    accent: '#dc2626',
    textColor: '#7f1d1d',
    labelTop: 'AMUL',
    labelMain: 'BUTTER',
    labelSub: 'Utterly Butterly',
  },
  britannia_cake_gobbles_choco: {
    brand: 'Britannia',
    packSize: '70 g',
    context: 'Soft chocolate sponge cake bar',
    dietary: 'veg',
    shape: 'bar',
    primary: '#78350f',
    secondary: '#451a03',
    accent: '#dc2626',
    labelTop: 'BRITANNIA',
    labelMain: 'GOBBLES',
    labelSub: 'Choco Cake',
  },
  cadbury_dairy_milk: {
    brand: 'Cadbury',
    packSize: '50 g',
    context: 'Classic creamy milk chocolate bar',
    dietary: 'veg',
    shape: 'bar',
    primary: '#581c87',
    secondary: '#3b0764',
    accent: '#6b21a8',
    labelTop: 'CADBURY',
    labelMain: 'Dairy Milk',
    labelSub: 'Milk Chocolate',
  },
  coca_cola_can: {
    brand: 'Coca-Cola',
    packSize: '300 ml',
    context: 'Chilled sparkling cola beverage can',
    dietary: 'veg',
    shape: 'can',
    primary: '#dc2626',
    secondary: '#991b1b',
    accent: '#b91c1c',
    labelTop: 'COCA-COLA',
    labelMain: 'Coca-Cola',
    labelSub: 'Original Taste',
  },
  diet_coke_can: {
    brand: 'Coca-Cola',
    packSize: '300 ml',
    context: 'Zero-sugar crisp cola can',
    dietary: 'veg',
    shape: 'can',
    primary: '#e5e7eb',
    secondary: '#9ca3af',
    accent: '#dc2626',
    textColor: '#ffffff',
    labelTop: 'DIET',
    labelMain: 'Diet Coke',
    labelSub: 'Zero Sugar',
  },
  everyuth_walnut_scrub: {
    brand: 'Everyuth',
    packSize: '100 g',
    context: 'Exfoliating walnut face scrub',
    dietary: 'care',
    shape: 'tube',
    primary: '#fb923c',
    secondary: '#ea580c',
    accent: '#7c2d12',
    labelTop: 'EVERYUTH',
    labelMain: 'WALNUT',
    labelSub: 'Exfoliating Scrub',
  },
  fun_flips_masala: {
    brand: 'Fun Flips',
    packSize: '60 g',
    context: 'Crunchy masala baked corn puffs',
    dietary: 'veg',
    shape: 'pouch',
    primary: '#f97316',
    secondary: '#c2410c',
    accent: '#facc15',
    textColor: '#431407',
    labelTop: 'FUN FLIPS',
    labelMain: 'MASALA',
    labelSub: 'Crunchy Puffs',
  },
  hide_n_seek: {
    brand: 'Parle',
    packSize: '100 g',
    context: 'Molded choco-chip cookies',
    dietary: 'veg',
    shape: 'pouch',
    primary: '#451a03',
    secondary: '#290f02',
    accent: '#92400e',
    labelTop: 'PARLE',
    labelMain: 'Hide & Seek',
    labelSub: 'Choco Chip',
  },
  jim_jam: {
    brand: 'Britannia',
    packSize: '60 g',
    context: 'Vanilla cream & raspberry jam biscuits',
    dietary: 'veg',
    shape: 'pouch',
    primary: '#db2777',
    secondary: '#9d174d',
    accent: '#1d4ed8',
    labelTop: 'BRITANNIA',
    labelMain: 'JIM JAM',
    labelSub: 'Cream & Jam',
  },
  knorr_hot_sour: {
    brand: 'Knorr',
    packSize: '43 g',
    context: 'Instant hot & sour vegetable soup',
    dietary: 'veg',
    shape: 'pouch',
    primary: '#15803d',
    secondary: '#14532d',
    accent: '#b91c1c',
    labelTop: 'KNORR',
    labelMain: 'HOT & SOUR',
    labelSub: 'Veg Soup',
  },
  maggie: {
    brand: 'Maggi',
    packSize: '70 g',
    context: '2-Minute Masala instant noodles',
    dietary: 'veg',
    shape: 'pouch',
    primary: '#facc15',
    secondary: '#ca8a04',
    accent: '#dc2626',
    labelTop: 'NESTLÉ',
    labelMain: 'MAGGI',
    labelSub: '2-Min Masala',
  },
  munch_max: {
    brand: 'Nestlé',
    packSize: '38 g',
    context: 'Crunchy coated chocolate wafer bar',
    dietary: 'veg',
    shape: 'bar',
    primary: '#b91c1c',
    secondary: '#7f1d1d',
    accent: '#1f2937',
    labelTop: 'NESTLÉ',
    labelMain: 'MUNCH MAX',
    labelSub: 'Crunchy Wafer',
  },
  nestle_kit_kat: {
    brand: 'Nestlé',
    packSize: '37.3 g',
    context: 'Crisp wafer fingers in milk chocolate',
    dietary: 'veg',
    shape: 'bar',
    primary: '#dc2626',
    secondary: '#991b1b',
    accent: '#ef4444',
    labelTop: 'NESTLÉ',
    labelMain: 'KitKat',
    labelSub: '4 Fingers',
  },
  nestle_milkybar: {
    brand: 'Nestlé',
    packSize: '25 g',
    context: 'Smooth & creamy white chocolate bar',
    dietary: 'veg',
    shape: 'bar',
    primary: '#f8fafc',
    secondary: '#cbd5e1',
    accent: '#eab308',
    textColor: '#1e3a8a',
    labelTop: 'NESTLÉ',
    labelMain: 'Milkybar',
    labelSub: 'White Choco',
  },
  parachute_coconut_oil: {
    brand: 'Parachute',
    packSize: '175 ml',
    context: '100% pure cold-pressed coconut oil',
    dietary: 'care',
    shape: 'bottle',
    primary: '#2563eb',
    secondary: '#1e40af',
    accent: '#1d4ed8',
    labelTop: 'PARACHUTE',
    labelMain: '100% PURE',
    labelSub: 'Coconut Oil',
  },
  parle_g_gold: {
    brand: 'Parle',
    packSize: '100 g',
    context: 'Rich glucose tea-time biscuits',
    dietary: 'veg',
    shape: 'pouch',
    primary: '#fbbf24',
    secondary: '#d97706',
    accent: '#b45309',
    labelTop: 'PARLE',
    labelMain: 'Parle-G',
    labelSub: 'Gold Biscuits',
  },
  parle_happy_happy: {
    brand: 'Parle',
    packSize: '60 g',
    context: 'Choco-chip crispy cookies',
    dietary: 'veg',
    shape: 'pouch',
    primary: '#0284c7',
    secondary: '#0369a1',
    accent: '#ca8a04',
    labelTop: 'PARLE',
    labelMain: 'Happy Happy',
    labelSub: 'Choco-Chip',
  },
  rin_bar: {
    brand: 'Rin',
    packSize: '130 g',
    context: 'Brightening laundry detergent bar',
    dietary: 'care',
    shape: 'box',
    primary: '#0ea5e9',
    secondary: '#0369a1',
    accent: '#1e3a8a',
    labelTop: 'RIN',
    labelMain: 'RIN BAR',
    labelSub: 'Bright Clean',
  },
};

const CATEGORY_DEMO_SPECS: Record<string, SkuVisualSpec> = {
  fruits: {
    brand: 'Fresh Farm',
    packSize: '500 g',
    context: 'Handpicked fresh produce item',
    dietary: 'veg',
    shape: 'box',
    primary: '#16a34a',
    secondary: '#15803d',
    accent: '#166534',
    labelTop: 'FRESH',
    labelMain: 'PRODUCE',
    labelSub: 'Demo Catalog',
  },
  beverages: {
    brand: 'Store Beverage',
    packSize: '300 ml',
    context: 'Chilled ready-to-drink beverage',
    dietary: 'veg',
    shape: 'can',
    primary: '#0284c7',
    secondary: '#0369a1',
    accent: '#075985',
    labelTop: 'DRINK',
    labelMain: 'BEVERAGE',
    labelSub: 'Demo Item',
  },
  bakery: {
    brand: 'Artisan Bake',
    packSize: '200 g',
    context: 'Freshly baked store item',
    dietary: 'veg',
    shape: 'box',
    primary: '#d97706',
    secondary: '#b45309',
    accent: '#78350f',
    labelTop: 'BAKERY',
    labelMain: 'FRESH BAKE',
    labelSub: 'Demo Item',
  },
  snacks: {
    brand: 'Store Snacks',
    packSize: '100 g',
    context: 'Packaged snack & confectionery item',
    dietary: 'veg',
    shape: 'pouch',
    primary: '#9333ea',
    secondary: '#6b21a8',
    accent: '#581c87',
    labelTop: 'SNACKS',
    labelMain: 'TREAT',
    labelSub: 'Demo Item',
  },
  dairy: {
    brand: 'Daily Dairy',
    packSize: '200 g',
    context: 'Chilled daily dairy essential',
    dietary: 'veg',
    shape: 'box',
    primary: '#eab308',
    secondary: '#ca8a04',
    accent: '#854d0e',
    labelTop: 'DAIRY',
    labelMain: 'FRESH',
    labelSub: 'Demo Item',
  },
  'personal care': {
    brand: 'Care Essentials',
    packSize: '100 ml',
    context: 'Daily personal care product',
    dietary: 'care',
    shape: 'bottle',
    primary: '#0d9488',
    secondary: '#115e59',
    accent: '#134e4a',
    labelTop: 'CARE',
    labelMain: 'ESSENTIAL',
    labelSub: 'Demo Item',
  },
  'home care': {
    brand: 'Home Clean',
    packSize: '150 g',
    context: 'Household cleaning essential',
    dietary: 'care',
    shape: 'box',
    primary: '#2563eb',
    secondary: '#1d4ed8',
    accent: '#1e3a8a',
    labelTop: 'HOME',
    labelMain: 'CLEAN',
    labelSub: 'Demo Item',
  },
};

export function getProductCatalogMeta(product: Product): ProductCatalogMeta {
  const detKey = (product.detector_class || '').trim().toLowerCase();
  if (detKey && SKU_SPECS[detKey]) {
    const spec = SKU_SPECS[detKey];
    const fallbackImageUrl = buildProductSvgDataUrl(spec);
    return {
      brand: spec.brand,
      packSize: spec.packSize,
      context: spec.context,
      dietary: spec.dietary,
      imageUrl: SKU_PHOTO_PATHS[detKey] || fallbackImageUrl,
      fallbackImageUrl,
    };
  }

  const catKey = (product.category || 'General').trim().toLowerCase();
  const baseSpec = CATEGORY_DEMO_SPECS[catKey] || {
    brand: 'Store Catalog',
    packSize: '1 unit',
    context: `${product.category || 'General'} retail item (Manual SKU)`,
    dietary: 'veg' as const,
    shape: 'box' as const,
    primary: '#7c3aed',
    secondary: '#5b21b6',
    accent: '#4c1d95',
    labelTop: (product.category || 'ITEM').slice(0, 10).toUpperCase(),
    labelMain: product.name.slice(0, 11).toUpperCase(),
    labelSub: 'Demo Item',
  };

  const demoImageUrl = buildProductSvgDataUrl({
    ...baseSpec,
    labelMain: product.name.split(' ').slice(0, 2).join(' ').slice(0, 12).toUpperCase() || baseSpec.labelMain,
  });

  return {
    brand: baseSpec.brand,
    packSize: baseSpec.packSize,
    context: `${product.category || 'General'} · Manual catalog item`,
    dietary: baseSpec.dietary,
    imageUrl: demoImageUrl,
    fallbackImageUrl: demoImageUrl,
  };
}

export function getCategoryThumbUrl(category: string, products: Product[]): string {
  const firstMatch = products.find(
    (p) => (p.category || 'General').toLowerCase() === category.toLowerCase()
  );
  if (firstMatch) {
    return getProductCatalogMeta(firstMatch).imageUrl;
  }
  const catKey = category.trim().toLowerCase();
  const spec = CATEGORY_DEMO_SPECS[catKey] || {
    brand: 'All',
    packSize: '',
    context: '',
    dietary: 'veg' as const,
    shape: 'box' as const,
    primary: '#9312ff',
    secondary: '#5b21b6',
    accent: '#4c1d95',
    labelTop: 'STORE',
    labelMain: category.slice(0, 9).toUpperCase(),
    labelSub: 'Catalog',
  };
  return buildProductSvgDataUrl(spec);
}

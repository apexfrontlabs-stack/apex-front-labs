export const STORAGE_PREFIX = 'afl:v1:';

export const STORAGE_KEYS = {
  TEMPLATES: `${STORAGE_PREFIX}templates`,
  BUNDLES: `${STORAGE_PREFIX}bundles`,
  ORDERS: `${STORAGE_PREFIX}orders`,
  LICENSES: `${STORAGE_PREFIX}licenses`,
  LEADS: `${STORAGE_PREFIX}leads`,
  COUPONS: `${STORAGE_PREFIX}coupons`,
  OFFER_STRIP: `${STORAGE_PREFIX}offer_strip`,
  USERS: `${STORAGE_PREFIX}users`,
  SESSION: `${STORAGE_PREFIX}session`,
};

export const THEME_STORAGE_KEY = `${STORAGE_PREFIX}theme`;

export const CATEGORIES = [
  'AI & SaaS',
  'Admin Dashboards',
  'E-Commerce',
  'Business',
  'Portfolio',
];

export const STACK_OPTIONS = [
  'React 18',
  'JavaScript',
  'TypeScript',
  'Vite',
  'Tailwind CSS',
];

export const LANGUAGE_OPTIONS = [
  'English',
  'Arabic RTL',
  'Chinese',
  'French',
  'German',
  'Urdu',
];

export const LEAD_STATUSES = [
  'New',
  'Contacted',
  'In Progress',
  'Won',
  'Closed',
];

export const LICENSE_TYPES = {
  standard: {
    id: 'standard',
    label: 'Standard License',
    subtitle: '1 production project',
    suggestedRange: '$19 – $25',
  },
  extended: {
    id: 'extended',
    label: 'Agency Extended',
    subtitle: 'Unlimited client & commercial projects',
    suggestedRange: '$49 – $59',
  },
};

export const MAX_IMAGES_PER_TEMPLATE = 10;
export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_ZIP_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB

export const ALLOWED_IMAGE_TYPES = ['image/webp', 'image/png', 'image/jpeg'];
export const ALLOWED_IMAGE_EXTENSIONS = ['.webp', '.png', '.jpg', '.jpeg'];

export const DEFAULT_OFFER_STRIP = {
  id: 'default-offer',
  isActive: true,
  badge: 'NEW LAUNCH',
  text: 'Get 25% OFF any multilingual React + Tailwind template — Use code LAUNCH25',
  couponCode: 'LAUNCH25',
  linkText: 'View Deals',
  linkUrl: '/templates',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

export const DEFAULT_LAUNCH_COUPON = {
  id: 'coupon-launch25',
  code: 'LAUNCH25',
  discountPercent: 25,
  expiresAt: null,
  maxUses: null,
  usedCount: 0,
  isActive: true,
  createdAt: '2026-01-01T00:00:00.000Z',
};

export const DEMO_ACCOUNTS = {
  admin: {
    id: 'usr-demo-admin',
    email: 'admin@apexfrontlabs.com',
    name: 'Demo Admin',
    role: 'ADMIN',
  },
  buyer: {
    id: 'usr-demo-buyer',
    email: 'buyer@example.com',
    name: 'Demo Buyer',
    role: 'BUYER',
  },
};

export const SERVICE_TIERS = [
  {
    id: 'setup-deploy',
    name: 'Template Setup & Deploy',
    priceLabel: '$149',
    priceNote: 'Fixed scope · 2–3 business days',
    summary:
      'We install, configure environment variables, connect your custom domain, and deploy any ApexFrontLabs template to your hosting provider.',
    deliverables: [
      'Repository setup and branding color/font configuration',
      'Environment configuration and production build verification',
      'Deployment to Vercel, Netlify, or your Linux VPS with HTTPS',
      'RTL/language routing smoke check across desktop and mobile',
    ],
  },
  {
    id: 'fullstack-backend',
    name: 'Full Node.js + PostgreSQL Backend',
    priceLabel: '$599',
    priceNote: 'Fixed scope · 1–2 weeks',
    summary:
      'A production REST API tailored to your chosen template with authentication, role-based access, database migrations, and verified payment webhooks.',
    deliverables: [
      'Node.js + Express REST API matching API_CONTRACT.md',
      'PostgreSQL schema, migrations, and parameterized queries',
      'JWT access + httpOnly cookie refresh auth flow',
      'Payment provider checkout and webhook verification',
    ],
  },
  {
    id: 'custom-saas-mvp',
    name: 'Custom Multilingual SaaS MVP',
    priceLabel: '$1,200+',
    priceNote: 'Custom scope · Timeline agreed per brief',
    summary:
      'End-to-end architecture, custom UI workflows, multilingual/Arabic RTL localization, admin tooling, and backend engineering built from your specification.',
    deliverables: [
      'Discovery workshop, API contract, and database design',
      'Custom React + Tailwind frontend with RTL and i18n parity',
      'Private admin dashboard, roles, audit records, and analytics',
      'Staging preview, production launch handoff, and setup docs',
    ],
  },
];

export const FAQ_ITEMS = [
  {
    q: 'What do I receive immediately after purchase?',
    a: 'Every purchase creates a license key in your My Downloads vault and unlocks the complete source .zip archive containing React components, Tailwind styling, localization files, and setup documentation.',
  },
  {
    q: 'What is the difference between Standard and Agency Extended licenses?',
    a: 'The Standard License covers 1 end-product or production project for yourself or a single client. Agency Extended permits unlimited client and commercial end-products without purchasing per-project seats.',
  },
  {
    q: 'Are Arabic RTL and multilingual layouts built in properly?',
    a: 'Templates tagged with Arabic RTL and 5 Languages use logical directional layout patterns and structured translation dictionaries so switching languages and right-to-left directionality works without breaking spacing or typography.',
  },
  {
    q: 'Do you include a backend or payment server inside templates?',
    a: 'Templates ship with a clean frontend and a documented API adapter interface ready to connect to your backend. If you need a Node.js + PostgreSQL API built for you, request a custom backend quote on our Services page.',
  },
  {
    q: 'How does the update policy work?',
    a: 'Each template listing clearly displays its current version and changelog. You receive access to the purchased release archive and setup documentation; major future version releases may be offered separately.',
  },
  {
    q: 'What is your refund policy?',
    a: 'Because digital source archives cannot be returned once downloaded, refunds are handled on a case-by-case basis if an archive is defective or materially differs from its listing. See our draft Refund Policy page for details.',
  },
];

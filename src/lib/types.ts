/** Shared shapes used by the storefront, the admin and the database layer. */

export type CategoryId = 'sb' | 'ip' | 'tug' | 'other';

export interface ColorOption {
  /** Short chip label, e.g. "ฟ้า" */
  label: string;
  /** Full name shown next to the legend, e.g. "ฟ้า Sky Blue" */
  name: string;
  /** CSS background for the swatch dot */
  swatch: string;
  /** Original Thai label, kept when the option is shown in another language. */
  labelTh?: string;
}

/** One size of a product. Its price and weight replace the product's own when chosen. */
export interface ProductSize {
  /** e.g. "สูง 6 cm", "S" */
  label: string;
  /** English label; empty uses the Thai one. */
  labelEn?: string;
  price: number;
  /** Weight per piece in kg, used for shipping. */
  kg: number;
  /** Out of stock: shown but can't be chosen. */
  soldOut?: boolean;
}

export interface ProductDetail {
  /** "แผ่นกระดาน 80 × 33 × 1.5 cm · รหัส 0101" */
  subtitle?: string;
  gallery?: { src: string; alt: string }[];
  /** YouTube links (watch, youtu.be or Shorts), shown after the photos in the gallery. */
  videos?: string[];
  /** Sizes the customer picks from; empty or missing means one size (the product's own price and weight). */
  sizes?: ProductSize[];
  /** Photo per colour, keyed by the colour's Thai label; the main image switches to it when that colour is chosen. */
  colorImages?: Record<string, string>;
  /** Colours that are out of stock (Thai labels): shown crossed out, can't be chosen. */
  soldOutColors?: string[];
  story?: { title: string; body: string; img: string; alt: string };
  moves?: { tag: string; tone: string; title: string; body: string }[];
  specs?: [string, string][];
  related?: string[];
  faq?: { q: string; a: string }[];
}

/** English copy for a product. Empty fields fall back to the Thai text. */
export interface ProductText {
  desc?: string;
  priceLabel?: string;
  badge?: string;
  subtitle?: string;
  specs?: [string, string][];
  story?: { title: string; body: string; alt: string };
  moves?: { tag: string; tone: string; title: string; body: string }[];
  faq?: { q: string; a: string }[];
  galleryAlts?: string[];
}

export type StockStatus = 'ready' | 'preorder';

export interface Product {
  slug: string;
  sort: number;
  cat: CategoryId;
  name: string;
  /** Thai one-line description */
  th: string;
  /** Price label as shown in listings, e.g. "เริ่ม ฿1,590" */
  priceLabel: string;
  /** Base unit price used by the cart and orders. */
  price: number;
  /** Weight per piece in kg, used for shipping. */
  kg: number;
  /** Main image URL (/images/..., Vercel Blob, or data: URL) */
  img: string;
  /** Lifestyle photos fill the tile; cut-out product shots are contained. */
  cover: boolean;
  badge: string;
  comingSoon: boolean;
  /** Made-to-measure items link to the custom-size calculator. */
  custom: boolean;
  colors: ColorOption[];
  colorsLabel: string;
  swatchesLabel: string;
  /** Offers magnets as an optional add-on (customer chooses yes/no). */
  magnets: boolean;
  /** How many magnets this product needs when the add-on is chosen. */
  magnetCount: number;
  sku: string;
  stock: StockStatus;
  visible: boolean;
  detail: ProductDetail;
  en: ProductText;
}

export interface ShippingTier {
  /** Upper bound in kg (exclusive); null for the last tier. */
  upToKg: number | null;
  fee: number;
}

export interface ShopSettings {
  /** nameEn is shown to English-language visitors. */
  bank: { name: string; nameEn?: string; number: string; holder: string };
  /** PromptPay phone or national ID; empty hides the QR. */
  promptpay: string;
  magnetPrice: number;
  /** Shop inbox: gets new-order and slip alerts, and customers' replies to order emails. */
  shopEmail: string;
  /** @deprecated magnets are now a fixed count per product (Product.magnetCount). */
  maxMagnets: number;
  shipping: ShippingTier[];
}

export type OrderStatus = 'รอชำระ' | 'ส่งสลิปแล้ว' | 'ยืนยันแล้ว' | 'จัดส่งแล้ว' | 'ยกเลิก';

export interface OrderItem {
  slug: string;
  name: string;
  opt: string;
  unitPrice: number;
  qty: number;
  kg: number;
  /** Stock variant "size|colour" (Thai labels) for catalogue items; absent on custom lines and older orders. */
  variant?: string;
}

export interface Order {
  id: string;
  createdAt: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  note: string;
  items: OrderItem[];
  subtotal: number;
  /** Discount code used (upper case), or '' */
  discountCode: string;
  /** Baht taken off the subtotal by the code */
  discount: number;
  /** Automatic promotion applied (name as shown at the time), or '' */
  promoName: string;
  /** Baht taken off by the promotion */
  promoDiscount: number;
  shipping: number;
  total: number;
  kg: number;
  status: OrderStatus;
  slipUrl: string;
  slipAt: string | null;
  confirmedAt: string | null;
  shippedAt: string | null;
  carrier: string;
  tracking: string;
  /** Where the order came from: 'web' (checkout) or the channel an admin entered it for (line, facebook, …). */
  source: string;
  /** Linked customer (see /admin/customers); null for guest orders that couldn't be linked. */
  customerId: string | null;
}

export type DiscountKind = 'percent' | 'amount';

export interface DiscountCode {
  /** Upper case, e.g. MOMMAM */
  code: string;
  /** percent: value is % off the subtotal · amount: value is baht off */
  kind: DiscountKind;
  value: number;
  active: boolean;
  /** Smallest subtotal the code works on (0 = any). */
  minSubtotal: number;
  /** Total uses allowed across all customers; null = unlimited. */
  maxUses: number | null;
  usedCount: number;
  /** Last day it works, ISO; null = no end date. */
  expiresAt: string | null;
  note: string;
  /** Who the code belongs to (an affiliate / partner), shown in the report. */
  affiliate: string;
  /** Commission for the affiliate, % of net sales (items after discount, no shipping) on paid orders. */
  commissionPercent: number;
  /** Tiered commission; when non-empty it replaces commissionPercent. Sorted by `from`, first tier from 0. */
  commissionTiers: CommissionTier[];
  /** whole: the tier reached sets the rate for all sales · marginal: each band is paid at its own rate */
  commissionTierMode: 'whole' | 'marginal';
  /** Secret part of the partner's link page (/partner/<key>); '' = no page yet. */
  partnerKey?: string;
  createdAt: string;
}

/** "Net sales from ฿from up → percent". */
export interface CommissionTier {
  from: number;
  percent: number;
}

/** An order that used a discount code, for the code report. */
export interface CodeOrder {
  id: string;
  createdAt: string;
  name: string;
  status: OrderStatus;
  discountCode: string;
  subtotal: number;
  discount: number;
  /** Automatic-promotion discount on the same order */
  promoDiscount: number;
  total: number;
}

/** An automatic discount: applies by itself when the cart meets the conditions during its dates. */
/** One product a combo needs (any size or colour), with its name as shown when the combo was saved. */
export interface ComboItem {
  slug: string;
  name: string;
  qty: number;
}

export interface Promotion {
  id: string;
  /** cart: spend ฿X on items · combo: buy these products together */
  type: 'cart' | 'combo';
  /** For combos: the products in one set. */
  comboItems: ComboItem[];
  /** Shown to customers, e.g. "ซื้อครบ ฿10,000 ลด 10%" */
  name: string;
  nameEn: string;
  active: boolean;
  /** First / last moment it runs (ISO); null = no limit. */
  startsAt: string | null;
  endsAt: string | null;
  /** Item subtotal needed (cart promotions). */
  minSubtotal: number;
  /** cart: off the subtotal · combo: per complete set (฿ off, or % off that set's items) */
  kind: DiscountKind;
  value: number;
  /** Cap for percent discounts (baht); null = no cap. */
  maxDiscount: number | null;
  /** true: a discount code can be used on top; false: the customer gets whichever of the two is bigger. */
  stackable: boolean;
  note: string;
  createdAt: string;
}

/** An article under Activities with your dogs, written in the admin. */
export interface Article {
  id: string;
  section: import('../data/activities').ActivitySection;
  /** URL part, e.g. "first-week-of-place-training" */
  slug: string;
  title: string;
  titleEn: string;
  /** One or two lines for cards and link previews. */
  excerpt: string;
  excerptEn: string;
  cover: string;
  /** Simple formatting: ## heading, - list, ![alt](image), a YouTube link on its own line, **bold**, [text](link). */
  body: string;
  bodyEn: string;
  published: boolean;
  publishedAt: string;
  updatedAt: string;
}

export type RequestKind = 'custom' | 'business';
export type RequestStatus = 'ใหม่' | 'ติดต่อแล้ว' | 'ปิดแล้ว';

export interface ShopRequest {
  id: string;
  kind: RequestKind;
  createdAt: string;
  status: RequestStatus;
  name: string;
  contact: string;
  /** Free-form fields from the form, shown as label/value pairs. */
  data: Record<string, string>;
}

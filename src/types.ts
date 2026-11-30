export interface BannerItem {
  id: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  linkUrl: string;
  active: boolean;
}

export interface PromoOffer {
  id: string;
  title: string;
  description: string;
  imageUrl: string;
  code: string;
  discountText: string;
  active: boolean;
}

export interface HomepageSectionsConfig {
  showFeatured: boolean;
  showCategories: boolean;
  showPromos: boolean;
  showHowItWorks: boolean;
  featuredTitle: string;
  categoriesTitle: string;
}

export interface ContactInfo {
  email: string;
  phone: string;
  whatsapp: string;
  telegram: string;
  supportHours: string;
  address: string;
}

export interface SocialLinks {
  facebook: string;
  instagram: string;
  youtube: string;
  discord: string;
  tiktok: string;
}

export interface SiteSettings {
  brandName: string;
  brandTagline: string;
  logoUrl: string;
  faviconUrl: string;
  noticeText: string;
  noticeActive: boolean;
  heroTitle: string;
  heroSubtitle: string;
  heroCtaText: string;
  heroCtaLink: string;
  banners: BannerItem[];
  promos: PromoOffer[];
  homepageSections: HomepageSectionsConfig;
  contact: ContactInfo;
  socials: SocialLinks;
  footerText: string;
  termsContent: string;
  privacyContent: string;
  updatedAt?: unknown;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  displayOrder: number;
  active: boolean;
  updatedAt?: unknown;
}

export type PackageIconType =
  | 'auto'
  | 'diamond'
  | 'weekly'
  | 'monthly'
  | 'levelup'
  | 'evo'
  | 'special';

export type PackageBadgeType = '' | 'popular' | 'best_selling';

export interface DiamondPackage {
  id: string;
  name: string;
  quantityLabel: string;
  price: number;
  originalPrice: number;
  costPrice?: number;
  promoLabel: string;
  bonusLabel?: string;
  badgeType?: PackageBadgeType;
  iconType?: PackageIconType;
  imageUrl: string;
  active: boolean;
  displayOrder: number;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  categoryId: string;
  categoryName: string;
  shortDescription: string;
  description: string;
  instructions: string;
  images: string[];
  requiresUid: boolean;
  uidLabel: string;
  requiresServerId: boolean;
  serverLabel: string;
  serverOptions: string[];
  packages: DiamondPackage[];
  isVoucherProduct?: boolean;
  autoGenerateVoucher?: boolean;
  redeemUrl?: string;
  active: boolean;
  featured: boolean;
  displayOrder: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PaymentMethod {
  id: string;
  name: string;
  accountNumber: string;
  accountType: 'Personal' | 'Merchant' | 'Agent';
  instructions: string;
  logoUrl: string;
  active: boolean;
  displayOrder: number;
  updatedAt?: unknown;
}

export type PaymentStatus = 'pending' | 'verified' | 'rejected';
export type OrderStatus = 'pending' | 'processing' | 'completed' | 'cancelled' | 'expired';
export type CustomerTier = 'regular' | 'vip' | 'reseller';

export interface SavedPlayerUid {
  id: string;
  label: string;
  gameName: string;
  playerUid: string;
  serverId: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerUid: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  productId: string;
  productName: string;
  productImage?: string;
  packageId: string;
  packageName: string;
  quantityLabel: string;
  unitPrice: number;
  totalAmount: number;
  couponCode?: string;
  couponDiscount?: number;
  tierDiscount?: number;
  flashSaleDiscount?: number;
  appliedTier?: CustomerTier;
  unitCost?: number;
  netProfit?: number;
  loyaltyPointsEarned?: number;
  fraudFlag?: boolean;
  fraudScore?: number;
  fraudReasons?: string[];
  distributorStatus?: 'none' | 'dispatched' | 'success' | 'failed';
  distributorRef?: string;
  playerUid: string;
  playerName?: string;
  playerIgn?: string;
  serverId: string;
  paymentType?: 'manual' | 'wallet';
  paymentMethodId: string;
  paymentMethodName: string;
  senderNumber: string;
  trxId: string;
  trxKey: string;
  screenshotUrl: string;
  voucherCode?: string;
  walletRefunded?: boolean;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  adminNote: string;
  notificationMessage: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  completedAt?: unknown;
}

export interface WalletTopup {
  id: string;
  customerUid: string;
  customerName: string;
  customerEmail: string;
  amount: number;
  paymentMethodId: string;
  paymentMethodName: string;
  senderNumber: string;
  trxId: string;
  trxKey: string;
  screenshotUrl: string;
  status: 'pending' | 'approved' | 'rejected';
  adminNote: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OrderTracking {
  orderNumber: string;
  productName: string;
  packageName: string;
  playerUidMasked: string;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  notificationMessage: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CustomerProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  phone: string;
  supportPin?: string;
  walletBalance: number;
  suspended: boolean;
  suspendedReason: string;
  tier?: CustomerTier;
  tierLocked?: boolean;
  loyaltyPoints?: number;
  referralCode?: string;
  referredBy?: string;
  referralRewarded?: boolean;
  totalSpent?: number;
  savedUids?: SavedPlayerUid[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Coupon {
  id: string;
  code: string;
  title: string;
  discountType: 'percent' | 'fixed';
  discountValue: number;
  minOrderAmount: number;
  maxDiscountAmount: number;
  usageLimit: number;
  perUserLimit: number;
  usedCount: number;
  active: boolean;
  expiresAt: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FlashSale {
  id: string;
  title: string;
  productId: string;
  productName: string;
  discountPercent: number;
  badgeText: string;
  startsAt: string;
  endsAt: string;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface VoucherCodeItem {
  id: string;
  productId: string;
  productName: string;
  packageId: string;
  packageName: string;
  code: string;
  status: 'unused' | 'claimed';
  claimedOrderId?: string;
  claimedOrderNumber?: string;
  claimedAt?: unknown;
  createdAt?: unknown;
}

export interface ApiFulfillmentLog {
  id: string;
  type: 'distributor' | 'payment_gateway' | 'pin_vault' | 'fraud_guard';
  orderNumber: string;
  endpoint: string;
  status: 'success' | 'failed' | 'pending';
  httpStatus?: number;
  message: string;
  responsePreview?: string;
  createdAt?: unknown;
}

export interface ReferralEvent {
  id: string;
  referrerUid: string;
  referredUid: string;
  referredEmail: string;
  eventType: 'referral_bonus' | 'loyalty_earn' | 'loyalty_redeem';
  orderNumber?: string;
  walletDelta: number;
  pointsDelta: number;
  note: string;
  createdAt?: unknown;
}

export interface StoreProgramConfig {
  vipSpendThreshold: number;
  vipDiscountPercent: number;
  resellerSpendThreshold: number;
  resellerDiscountPercent: number;
  referralBonusAmount: number;
  loyaltyPercent: number;
  loyaltyPointValueBdt: number;
  fraudMaxFailedTrxPerHour: number;
  fraudMaxOrdersPer10Min: number;
  gatewayEnabled: boolean;
  gatewayProvider: 'none' | 'uddoktapay' | 'sslcommerz' | 'bkash_merchant' | 'nagad_merchant';
}

export interface SupportTicket {
  id: string;
  customerUid: string;
  customerName: string;
  customerEmail: string;
  orderNumber: string;
  subject: string;
  message: string;
  status: 'open' | 'replied' | 'closed';
  adminReply: string;
  repliedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PaymentHistoryEntry {
  id: string;
  orderId: string;
  orderNumber: string;
  trxId: string;
  paymentMethodName: string;
  senderNumber: string;
  amount: number;
  action: 'approved' | 'rejected';
  note: string;
  adminEmail: string;
  createdAt?: unknown;
}

export interface StaffPermissions {
  products: boolean;
  orders: boolean;
  payments: boolean;
  customers: boolean;
  customization: boolean;
  settings: boolean;
}

export interface StaffMember {
  id: string;
  email: string;
  name: string;
  role: 'super_admin' | 'admin' | 'sub_admin';
  active: boolean;
  permissions: StaffPermissions;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AuditLogEntry {
  id: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string;
  details: string;
  createdAt?: unknown;
}

export interface CustomerNotification {
  id: string;
  customerUid: string;
  orderId: string;
  orderNumber: string;
  title: string;
  message: string;
  read: boolean;
  createdAt?: unknown;
}

export interface AdminSessionUser {
  email: string;
  name: string;
  role: 'super_admin' | 'admin' | 'sub_admin';
  permissions: StaffPermissions;
}

export interface SmsPaymentRecord {
  trxId: string;
  amount: number;
  method: 'bKash' | 'Nagad';
  rawText: string;
  used: boolean;
  receivedAt?: unknown;
  usedAt?: unknown;
  usedOrderNumber?: string;
}

export interface CustomerReview {
  id: string;
  customerUid: string;
  customerName: string;
  productId?: string;
  productName: string;
  packageName?: string;
  orderNumber?: string;
  rating: number;
  comment: string;
  approved: boolean;
  verifiedPurchase: boolean;
  source?: 'customer' | 'seeded';
  createdAt?: unknown;
  createdAtMs?: number;
}

export interface ResellerApiKey {
  id: string;
  label: string;
  customerUid: string;
  customerEmail: string;
  keyPrefix: string;
  active: boolean;
  totalRequests: number;
  totalSpent: number;
  createdAtMs?: number;
  lastUsedAtMs?: number;
}

export type BroadcastSeverity = 'Informational' | 'Warning' | 'Critical';

export interface BroadcastNoticePayload {
  broadcastId: string;
  subject: string;
  severity: BroadcastSeverity;
  subHeading: string;
  banglaMessage: string;
  englishMessage: string;
  currentStatus: string;
  resumeTime: string;
  ctaText: string;
  websiteUrl: string;
  sendEmail: boolean;
  publishToWebsite: boolean;
}

export interface ActiveWebsiteNotice {
  broadcastId: string;
  title: string;
  subHeading: string;
  banglaMessage: string;
  englishMessage: string;
  currentStatus: string;
  resumeTime: string;
  severity: BroadcastSeverity;
  ctaText: string;
  websiteUrl: string;
  isActive: boolean;
  updatedAt?: unknown;
  updatedBy?: string;
}

export interface BroadcastHistoryEntry {
  broadcastId: string;
  subject: string;
  subHeading: string;
  severity: BroadcastSeverity;
  sendEmail: boolean;
  publishToWebsite: boolean;
  totalRecipients: number;
  submittedCount: number;
  failedCount: number;
  errorSummary: string;
  status: 'sending' | 'completed' | 'partial' | 'failed' | 'website_only';
  actorEmail: string;
  createdAt?: unknown;
  completedAt?: unknown;
  createdAtMs?: number;
  completedAtMs?: number;
}

export interface UnverifiedPayment {
  id: string;
  customerUid: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  supportPin?: string;
  productId: string;
  productName: string;
  packageId: string;
  packageName: string;
  quantityLabel?: string;
  playerUid: string;
  playerName?: string;
  playerIgn?: string;
  serverId: string;
  paymentMethodId: string;
  paymentMethodName: string;
  senderNumber: string;
  trxId: string;
  trxKey: string;
  screenshotUrl?: string;
  couponCode?: string;
  unitPrice?: number;
  totalAmount: number;
  reason?: string;
  status: 'pending' | 'approved' | 'rejected';
  approvedOrderId?: string;
  approvedOrderNumber?: string;
  adminNote?: string;
  reviewedBy?: string;
  reviewedAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface WalletTransaction {
  id: string;
  customerUid: string;
  customerEmail?: string;
  supportPin?: string;
  type: 'credit' | 'debit';
  source:
    | 'admin_adjustment'
    | 'wallet_topup'
    | 'order_payment'
    | 'order_refund'
    | 'loyalty_redeem'
    | 'referral_bonus';
  amount: number;
  balanceBefore: number;
  balanceAfter: number;
  reason: string;
  referenceId?: string;
  actorEmail?: string;
  createdAt?: unknown;
}

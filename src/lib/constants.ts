/**
 * Centralized constants for Ovi Mobile.
 *
 * These are the canonical value sets backing the "string enum" fields in
 * prisma/schema.prisma (SQLite has no native enum type, see the note at the
 * top of that file). Always import from here instead of hardcoding string
 * literals in components or server code.
 */

export const ROLES = {
  ADMIN: "ADMIN",
  RETAIL_CUSTOMER: "RETAIL_CUSTOMER",
  WHOLESALE_MERCHANT: "WHOLESALE_MERCHANT",
  SALES_REPRESENTATIVE: "SALES_REPRESENTATIVE",
  /// Warehouse picker/preparer staff — deliberately least-privilege: never
  /// treated as ADMIN anywhere. Restricted server-side to warehouse
  /// STOCK_OUT (single-item and bulk) and read-only order/inventory access
  /// — see requireRole call sites in src/app/admin/inventory/actions.ts and
  /// the ADMIN-only nested layouts under src/app/admin/*/layout.tsx.
  ADMIN_ASSISTANT: "ADMIN_ASSISTANT",
} as const;

export const MERCHANT_STATUSES = {
  PENDING: "PENDING",
  APPROVED: "APPROVED",
  REJECTED: "REJECTED",
  SUSPENDED: "SUSPENDED",
} as const;

export const STOCK_LOCATION_TYPES = {
  WAREHOUSE: "WAREHOUSE",
  REP_CAR: "REP_CAR",
} as const;

export const STOCK_MOVEMENT_TYPES = {
  PURCHASE_IN: "PURCHASE_IN",
  TRANSFER: "TRANSFER",
  SALE_OUT: "SALE_OUT",
  RETURN_IN: "RETURN_IN",
  /// Physical units leaving a REP_CAR because an ADMIN reversed/cancelled a
  /// previously-created REP sales return (src/lib/sales-return-reversal.ts)
  /// — the exact opposite of RETURN_IN, and the only movement type that
  /// removes stock the return added. Never used for anything else, and
  /// never allowed to drive REP_CAR quantity negative (see
  /// decrementInventoryAtomic in inventory-transactions.ts).
  SALES_RETURN_REVERSAL_OUT: "SALES_RETURN_REVERSAL_OUT",
  ADJUSTMENT: "ADJUSTMENT",
  REP_ASSIGNMENT: "REP_ASSIGNMENT",
  REP_RETURN: "REP_RETURN",
  STOCK_IN: "STOCK_IN",
  STOCK_OUT: "STOCK_OUT",
  ORDER_RESERVED: "ORDER_RESERVED",
  ORDER_RELEASED: "ORDER_RELEASED",
  ORDER_FULFILLED: "ORDER_FULFILLED",
  RETURNED: "RETURNED",
  VARIANT_ALLOCATION: "VARIANT_ALLOCATION",
  VARIANT_ALLOCATION_SOURCE: "VARIANT_ALLOCATION_SOURCE",
} as const;

export const PRODUCT_VARIANT_MODES = {
  NONE: "NONE",
  PHONE_COMPATIBILITY: "PHONE_COMPATIBILITY",
} as const;

/** How a product's stock quantity is tracked — independent of
 * PRODUCT_VARIANT_MODES (the older phone-model-only variant system).
 * TOTAL_STOCK is a single plain quantity per location (the default for
 * every product). DEVICE_MODEL_COLOR splits stock into independent
 * quantities per device brand + model + color combination (DeviceColorVariant)
 * — used for phone cases and similar accessories. See the Product/
 * DeviceColorVariant doc comments in prisma/schema.prisma. */
export const PRODUCT_INVENTORY_TRACKING_MODES = {
  TOTAL_STOCK: "TOTAL_STOCK",
  DEVICE_MODEL_COLOR: "DEVICE_MODEL_COLOR",
} as const;

export const VARIANT_ALLOCATION_STATUSES = {
  NOT_REQUIRED: "NOT_REQUIRED",
  PENDING: "PENDING",
  READY: "READY",
} as const;

/** Subset of STOCK_MOVEMENT_TYPES usable from the Phase 7 manual adjustment
 * form. Other movement types exist as constants for future phases (order
 * stock fulfillment, sales rep stock, etc.) but are not created anywhere yet. */
export const MANUAL_STOCK_MOVEMENT_TYPES = {
  STOCK_IN: "STOCK_IN",
  STOCK_OUT: "STOCK_OUT",
  ADJUSTMENT: "ADJUSTMENT",
} as const;

export const ORDER_STATUSES = {
  PENDING: "PENDING",
  CONFIRMED: "CONFIRMED",
  PREPARING: "PREPARING",
  OUT_FOR_DELIVERY: "OUT_FOR_DELIVERY",
  DELIVERED: "DELIVERED",
  CANCELLED: "CANCELLED",
  RETURNED: "RETURNED",
} as const;

export const ORDER_SOURCES = {
  RETAIL: "RETAIL",
  WHOLESALE: "WHOLESALE",
  REP_SALE: "REP_SALE",
  /** Manual order entered by an admin from the office/warehouse counter —
   * see /admin/orders/new. */
  ADMIN_MANUAL: "ADMIN_MANUAL",
} as const;

/** Rep car-stock restock request lifecycle. Stock only ever mutates on the
 * PENDING -> ... -> COMPLETED transition (see completeStockRequest). */
export const STOCK_REQUEST_STATUSES = {
  PENDING: "PENDING",
  REVIEWED: "REVIEWED",
  PREPARED: "PREPARED",
  COMPLETED: "COMPLETED",
  REJECTED: "REJECTED",
} as const;

export const STOCK_REQUEST_TYPES = {
  /** The only type implemented in Phase 27 — rep asks for stock to be
   * loaded into their car. A RETURN request type is a future-phase idea. */
  RESTOCK: "RESTOCK",
} as const;

export const STOCK_RETURN_STATUSES = {
  PENDING: "PENDING",
  APPROVED: "APPROVED",
  REJECTED: "REJECTED",
  COMPLETED: "COMPLETED",
} as const;

/// A car-load's intent, chosen by the admin on /admin/reps/[id]/assign-stock.
/// CAR_STOCK is the original/default behavior — general car stock, not tied
/// to any customer. CUSTOMER_ORDER additionally creates a RepCustomerOrder
/// template — see its schema doc comment.
export const REP_LOAD_TYPES = {
  CAR_STOCK: "CAR_STOCK",
  CUSTOMER_ORDER: "CUSTOMER_ORDER",
} as const;

export const REP_CUSTOMER_ORDER_STATUSES = {
  OPEN: "OPEN",
  COMPLETED: "COMPLETED",
  CANCELLED: "CANCELLED",
} as const;

/** Real events actually written today: LOGIN / LOGOUT (see
 * src/lib/auth/session.ts). The rest are modeled and ready for the
 * storefront to start writing, but nothing fabricates them — see the Users
 * admin feature report for why they aren't wired yet. */
export const USER_ACTIVITY_EVENT_TYPES = {
  LOGIN: "LOGIN",
  LOGOUT: "LOGOUT",
  PRODUCT_VIEWED: "PRODUCT_VIEWED",
  ADDED_TO_CART: "ADDED_TO_CART",
  REMOVED_FROM_CART: "REMOVED_FROM_CART",
  CHECKOUT_STARTED: "CHECKOUT_STARTED",
  ORDER_CREATED: "ORDER_CREATED",
  ORDER_CANCELLED: "ORDER_CANCELLED",
  SEARCH_QUERY: "SEARCH_QUERY",
  ADMIN_ACTION: "ADMIN_ACTION",
} as const;

export const ADMIN_AUDIT_ACTIONS = {
  ROLE_CHANGED: "ROLE_CHANGED",
  REP_PROFILE_CREATED: "REP_PROFILE_CREATED",
  ACCOUNT_DISABLED: "ACCOUNT_DISABLED",
  ACCOUNT_ENABLED: "ACCOUNT_ENABLED",
  MERCHANT_APPROVED: "MERCHANT_APPROVED",
  MERCHANT_REJECTED: "MERCHANT_REJECTED",
  MERCHANT_SUSPENDED: "MERCHANT_SUSPENDED",
  MERCHANT_STATUS_RESET: "MERCHANT_STATUS_RESET",
  /// Written by mergeMerchants (src/lib/merchant-merge.ts) when an ADMIN
  /// merges a duplicate merchant record into a canonical one. targetUserId
  /// prefers the SURVIVING merchant's own linked User (if login-based),
  /// falling back to the MERGED-AWAY merchant's User, matching
  /// updateMerchantStatus's own "skip logging when neither side has a
  /// linked User" precedent (see mergeMerchants — a purely login-less
  /// merge still performs the data merge, it just has nothing meaningful
  /// to log against a User account). newValue/oldValue carry both merchant
  /// ids/names and the before/after account balances — never a password,
  /// token, or session value.
  MERCHANT_MERGED: "MERCHANT_MERGED",
  PASSWORD_RESET: "PASSWORD_RESET",
  /// "Act as Sales Representative" impersonation — see
  /// src/lib/auth/impersonation.ts. targetUserId on these two rows is
  /// always the impersonated rep's own User.id (never the rep's
  /// SalesRepresentative.id), matching every other AdminAuditLog row's
  /// convention. newValue/oldValue carry the SalesRepresentative.id and
  /// employeeCode for readable traceability — never a password/token/
  /// session value.
  IMPERSONATION_STARTED: "IMPERSONATION_STARTED",
  IMPERSONATION_ENDED: "IMPERSONATION_ENDED",
  /// Business writes performed by an ADMIN while impersonating a rep — one
  /// row per mutating REP action, written ONLY when
  /// EffectiveRepresentative.isImpersonating === true (a genuine REP
  /// session never creates any of these). targetUserId is always the
  /// impersonated rep's own User.id; adminUserId is always the REAL admin
  /// driving the browser — this is the "administrative real actor" record,
  /// entirely separate from business ownership, which continues to belong
  /// to the rep (Order.createdByRepId / AccountPayment.createdById /
  /// StockRequest.salesRepId are never touched by this). newValue carries
  /// only structured, non-secret entity ids/numbers — never a password,
  /// token, session id, or DATABASE_URL. See the REP action files under
  /// src/app/rep/**/actions.ts for where each of these is written, and
  /// prefer writing it in the SAME transaction as the business write it
  /// documents wherever that transaction's own tx client is reachable.
  IMPERSONATED_REP_SALE_CREATED: "IMPERSONATED_REP_SALE_CREATED",
  IMPERSONATED_REP_SALE_CORRECTED: "IMPERSONATED_REP_SALE_CORRECTED",
  IMPERSONATED_REP_PAYMENT_CREATED: "IMPERSONATED_REP_PAYMENT_CREATED",
  IMPERSONATED_REP_PAYMENT_CANCELLED: "IMPERSONATED_REP_PAYMENT_CANCELLED",
  IMPERSONATED_REP_PAYMENT_REPLACED: "IMPERSONATED_REP_PAYMENT_REPLACED",
  IMPERSONATED_REP_STOCK_REQUEST_CREATED: "IMPERSONATED_REP_STOCK_REQUEST_CREATED",
  IMPERSONATED_REP_SALES_RETURN_CREATED: "IMPERSONATED_REP_SALES_RETURN_CREATED",
  /// Lightweight Ovi AI usage event — see src/app/admin/ai/actions.ts. Logs
  /// only the real user id, role, and a coarse intent category (e.g.
  /// "INVENTORY", "SALES") per query turn — never the message text or the
  /// assistant's reply. targetUserId is always the same user's own id (a
  /// self-directed usage event, not an admin acting on another user).
  OVI_AI_QUERY: "OVI_AI_QUERY",
} as const;

/** Derived from User.passwordHash: Google-authenticated accounts are always
 * created with passwordHash: null (see src/app/auth/google/callback/route.ts) —
 * no separate column needed to know how a user registered. */
export const REGISTRATION_METHODS = {
  GOOGLE: "GOOGLE",
  EMAIL_PASSWORD: "EMAIL_PASSWORD",
} as const;

export const DEFAULT_CURRENCY = "ILS" as const;

export const PAYMENT_METHODS = {
  CASH_ON_DELIVERY: "CASH_ON_DELIVERY",
  /** Immediate in-person cash sale (e.g. rep direct sale) — distinct from
   * CASH_ON_DELIVERY, which implies payment happens later at delivery. */
  CASH: "CASH",
} as const;

export const PAYMENT_STATUSES = {
  PENDING: "PENDING",
  /** Some but not all of the total has been received — see
   * Order.paidAmountCents. */
  PARTIAL: "PARTIAL",
  PAID: "PAID",
  FAILED: "FAILED",
  REFUNDED: "REFUNDED",
} as const;

/** How a debt installment against a CustomerAccount was settled — a
 * separate concern from PAYMENT_METHODS above, which describes how a *sale*
 * was paid at order time, not how a running balance was later paid down. */
export const ACCOUNT_PAYMENT_METHODS = {
  CASH: "CASH",
  BANK_TRANSFER: "BANK_TRANSFER",
  CHEQUE: "CHEQUE",
  OTHER: "OTHER",
} as const;

/** AccountPayment.origin — MANUAL (a standalone payment recorded directly
 * against an account, by ADMIN/ADMIN_ASSISTANT/a rep) or SALE_INITIAL (the
 * "paid now" portion recorded at the same moment as a sale, linked via
 * AccountPayment.sourceOrderId). Every NEW payment must set one of these
 * explicitly; null is reserved for legacy rows that predate this column
 * (never backfilled) — see the schema doc comment on AccountPayment.origin. */
export const ACCOUNT_PAYMENT_ORIGINS = {
  MANUAL: "MANUAL",
  SALE_INITIAL: "SALE_INITIAL",
} as const;

/** OnlineSale.category — the three online-sale commission tiers on the
 * ADMIN-only "أون لاين" ledger (/admin/online). See ONLINE_SALE_CATEGORY_CONFIG
 * in src/lib/online-sales.ts for the canonical rate (basis points) and
 * Arabic label each carries today; that ledger is fully independent from
 * Order/AccountPayment/Merchant/Inventory — see OnlineSale's own schema doc
 * comment. */
export const ONLINE_SALE_CATEGORIES = {
  WHOLESALE: "WHOLESALE",
  SUPER_WHOLESALE: "SUPER_WHOLESALE",
  RETAIL: "RETAIL",
} as const;

/** Active products with total on-hand quantity below this are "low stock"
 * on the admin dashboard. */
export const LOW_STOCK_THRESHOLD = 5;

/** Products created within this window may truthfully be labeled as new. */
export const NEW_PRODUCT_DAYS = 14;

/** Neutral upper bound accepted by public catalog price filters (5,000,000 ILS). */
export const MAX_CATALOG_PRICE_CENTS = 500_000_000;

/** Admin dashboard sidebar navigation (skeleton — links are placeholders). */
export const ADMIN_NAV_ITEMS = [
  { label: "Overview", labelAr: "نظرة عامة", href: "/admin" },
  { label: "Ovi AI", labelAr: "Ovi AI", href: "/admin/ai" },
  { label: "Products", labelAr: "المنتجات", href: "/admin/products" },
  { label: "Categories", labelAr: "الأقسام", href: "/admin/categories" },
  { label: "Brands", labelAr: "العلامات التجارية", href: "/admin/brands" },
  { label: "Colors", labelAr: "الألوان", href: "/admin/colors" },
  { label: "Phone Compatibility", labelAr: "ماركات وموديلات الهواتف", href: "/admin/phone-devices" },
  { label: "Suppliers", labelAr: "الموردون", href: "/admin/suppliers" },
  { label: "Inventory", labelAr: "المخزون", href: "/admin/inventory" },
  { label: "Receive Stock", labelAr: "إدخال منتجات", href: "/admin/inventory/receive" },
  { label: "Issue Stock", labelAr: "إخراج منتجات", href: "/admin/inventory/issue" },
  { label: "Company Inventory", labelAr: "مخزون الشركة", href: "/admin/inventory/overview" },
  { label: "Orders", labelAr: "الطلبات", href: "/admin/orders" },
  { label: "Sales & Payments Reports", labelAr: "تقارير المبيعات والدفعات", href: "/admin/reports" },
  { label: "Users", labelAr: "المستخدمون", href: "/admin/users" },
  { label: "Merchants", labelAr: "التجار", href: "/admin/merchants" },
  { label: "Super Wholesale", labelAr: "جملة الجملة", href: "/admin/super-wholesale" },
  { label: "Sales Reps", labelAr: "المندوبون", href: "/admin/reps" },
  { label: "Car Stock Requests", labelAr: "طلبات السيارة", href: "/admin/rep-requests" },
  { label: "Accounts", labelAr: "الحسابات", href: "/admin/accounts" },
  { label: "Online", labelAr: "أون لاين", href: "/admin/online" },
] as const;

/** Restricted admin-shell navigation for ADMIN_ASSISTANT (مساعد الأدمن) —
 * used by AdminSidebar/AdminTopbar instead of ADMIN_NAV_ITEMS when the
 * signed-in user's role is ADMIN_ASSISTANT. Every href here must also be
 * reachable server-side for that role (see the per-section ADMIN-only
 * nested layout.tsx files under src/app/admin — every admin subsection NOT
 * listed here sits behind one) — this list existing is a UX convenience,
 * not the actual access boundary. "إدخال منتجات"/"إخراج منتجات" point at
 * the two dedicated single-direction WAREHOUSE stock-movement pages (see
 * /admin/inventory/receive, /admin/inventory/issue) — deliberately never the
 * combined /admin/inventory/adjust screen, which is ADMIN-only (Correction,
 * an absolute-quantity operation, was never part of this role's scope). */
export const ADMIN_ASSISTANT_NAV_ITEMS = [
  { label: "Ovi AI", labelAr: "Ovi AI", href: "/admin/ai" },
  { label: "Orders", labelAr: "الطلبات", href: "/admin/orders" },
  { label: "Sales & Payments Reports", labelAr: "تقارير المبيعات والدفعات", href: "/admin/reports" },
  { label: "Inventory", labelAr: "المخزون", href: "/admin/inventory" },
  { label: "Receive Stock", labelAr: "إدخال منتجات", href: "/admin/inventory/receive" },
  { label: "Issue Stock", labelAr: "إخراج منتجات", href: "/admin/inventory/issue" },
  { label: "Movement Log", labelAr: "حركات المخزون", href: "/admin/inventory/movements" },
  { label: "Company Inventory", labelAr: "مخزون الشركة", href: "/admin/inventory/overview" },
  { label: "Load Rep Car", labelAr: "تعبئة سيارة / طلبية زبون", href: "/admin/reps" },
  { label: "Office Sale", labelAr: "بيع من المكتب", href: "/admin/orders/new" },
] as const;

/** Rep dashboard sidebar/topbar navigation — same shape as ADMIN_NAV_ITEMS,
 * consumed by RepSidebar/RepTopbar. "تصفح المنتجات" deliberately points at
 * the public storefront catalog, not a /rep/** route — a rep browses
 * products the same way a customer does. */
export const REP_NAV_ITEMS = [
  { label: "Overview", labelAr: "نظرة عامة", href: "/rep" },
  { label: "New Sale", labelAr: "بيع جديد", href: "/rep/sales/new" },
  { label: "My Sales", labelAr: "مبيعاتي", href: "/rep/sales" },
  { label: "Merchants", labelAr: "التجار", href: "/rep/merchants" },
  { label: "New Stock Request", labelAr: "طلب تزويد مخزون", href: "/rep/requests/new" },
  { label: "My Requests", labelAr: "طلباتي", href: "/rep/requests" },
  { label: "Car Stock", labelAr: "مخزون السيارة", href: "/rep/stock" },
  { label: "Movement Log", labelAr: "سجل الحركات", href: "/rep/movements" },
  { label: "Browse Products", labelAr: "تصفح المنتجات", href: "/products" },
] as const;

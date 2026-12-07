import { defineSchema, defineTable } from 'convex/server';
import { v } from 'convex/values';
import {
  callOutcomeV,
  carrierV,
  confirmationStatusV,
  deliveryTypeV,
  encryptedV,
  localeV,
  orderSourceV,
  roleV,
  shippingStatusV,
} from './validators';

export default defineSchema({
  // App-owned users table; Convex Auth 2.x components store only identities/sessions.
  users: defineTable({
    email: v.optional(v.string()),
    firstName: v.optional(v.string()),
    lastName: v.optional(v.string()),
    phone: v.optional(v.string()),
    locale: v.optional(localeV),
    activeMerchantId: v.optional(v.id('merchants')),
    /** When the user proved they own their sign-in email (6-digit code). */
    emailVerifiedAt: v.optional(v.number()),
  }).index('by_email', ['email']),

  // Sign-up email verification codes. Only the code's hash is stored.
  emailCodes: defineTable({
    userId: v.id('users'),
    codeHash: v.string(),
    expiresAt: v.number(),
    attempts: v.number(),
  }).index('by_user', ['userId']),

  // ---------- Tenancy ----------
  merchants: defineTable({
    name: v.string(),
    slug: v.string(), // store subdomain
    plan: v.union(v.literal('trial'), v.literal('paid')),
    /** Account approval by a platform admin. Missing = created before approvals existed = active. */
    status: v.optional(v.union(v.literal('pending'), v.literal('active'), v.literal('suspended'))),
    trialEndsAt: v.number(),
    /** Paid plan id from shared/billing PLANS, and when the paid period ends. */
    planId: v.optional(v.string()),
    planEndsAt: v.optional(v.number()),
    orderQuota: v.number(),
    ordersUsed: v.number(),
    locale: localeV,
    settings: v.object({
      maxCallAttempts: v.number(),
      retryDelayMinutes: v.array(v.number()),
      /** Wilaya parcels leave from, needed to create parcels at some carriers. */
      originWilayaCode: v.optional(v.number()),
    }),
    createdBy: v.id('users'),
  })
    .index('by_slug', ['slug'])
    .index('by_status', ['status']),

  // Manual subscription payments (BaridiMob, CCP, Binance Pay), approved by a platform admin.
  payments: defineTable({
    merchantId: v.id('merchants'),
    submittedBy: v.id('users'),
    planId: v.string(),
    months: v.number(),
    method: v.union(v.literal('baridimob'), v.literal('ccp'), v.literal('binance')),
    amountDzd: v.number(),
    amountUsdt: v.optional(v.number()),
    reference: v.string(),
    receiptId: v.optional(v.id('_storage')),
    status: v.union(v.literal('pending'), v.literal('approved'), v.literal('rejected')),
    reviewedBy: v.optional(v.id('users')),
    reviewedAt: v.optional(v.number()),
    note: v.optional(v.string()),
  })
    .index('by_merchant', ['merchantId'])
    .index('by_status', ['status']),

  // One-time "forgot password" links. Only the token's hash is stored.
  passwordResets: defineTable({
    userId: v.id('users'),
    tokenHash: v.string(),
    expiresAt: v.number(),
  })
    .index('by_token_hash', ['tokenHash'])
    .index('by_user', ['userId']),

  memberships: defineTable({
    merchantId: v.id('merchants'),
    userId: v.id('users'),
    role: roleV,
  })
    .index('by_user', ['userId'])
    .index('by_merchant', ['merchantId'])
    .index('by_merchant_user', ['merchantId', 'userId']),

  invitations: defineTable({
    merchantId: v.id('merchants'),
    email: v.string(),
    role: roleV,
    tokenHash: v.string(),
    expiresAt: v.number(),
    status: v.union(v.literal('pending'), v.literal('accepted'), v.literal('revoked')),
  })
    .index('by_token', ['tokenHash'])
    .index('by_merchant', ['merchantId']),

  // ---------- Shopify ----------
  shopifyStores: defineTable({
    merchantId: v.id('merchants'),
    shopDomain: v.string(),
    accessToken: encryptedV,
    scopes: v.string(),
    status: v.union(v.literal('active'), v.literal('disconnected')),
  })
    .index('by_shop_domain', ['shopDomain'])
    .index('by_merchant', ['merchantId']),

  oauthStates: defineTable({
    nonce: v.string(),
    merchantId: v.id('merchants'),
    shopDomain: v.string(),
    expiresAt: v.number(),
  }).index('by_nonce', ['nonce']),

  webhookEvents: defineTable({
    storeId: v.id('shopifyStores'),
    merchantId: v.id('merchants'),
    webhookId: v.string(),
    nextAttemptAt: v.optional(v.number()),
    topic: v.string(),
    payload: v.string(),
    status: v.union(v.literal('received'), v.literal('processed'), v.literal('failed')),
    attempts: v.number(),
    error: v.optional(v.string()),
  })
    .index('by_webhook_id', ['webhookId'])
    .index('by_status', ['status', 'nextAttemptAt']),

  // ---------- Google Sheets (public link, CSV export) ----------
  sheetSources: defineTable({
    merchantId: v.id('merchants'),
    sheetId: v.string(),
    gid: v.string(),
    url: v.string(),
    active: v.boolean(),
    /** Column index per field, detected from the header row. */
    mapping: v.optional(v.record(v.string(), v.number())),
    headers: v.optional(v.array(v.string())),
    lastSyncAt: v.optional(v.number()),
    lastError: v.optional(v.string()),
    lastCreated: v.optional(v.number()),
    lastSkipped: v.optional(v.number()),
    totalRows: v.optional(v.number()),
    // Set when the sheet is read through a connected Google account instead of a public link.
    googleAccountId: v.optional(v.id('googleAccounts')),
    fileName: v.optional(v.string()),
    tabTitle: v.optional(v.string()),
    storeName: v.optional(v.string()),
    /** First data row (the header is the row above it). */
    startRow: v.optional(v.number()),
    mergeVariant: v.optional(v.boolean()),
  })
    .index('by_merchant', ['merchantId'])
    .index('by_active', ['active'])
    .index('by_google_account', ['googleAccountId']),

  googleAccounts: defineTable({
    merchantId: v.id('merchants'),
    email: v.string(),
    refreshToken: encryptedV,
    connectedBy: v.id('users'),
    status: v.union(v.literal('active'), v.literal('revoked')),
  })
    .index('by_merchant', ['merchantId'])
    .index('by_merchant_email', ['merchantId', 'email']),

  googleOAuthStates: defineTable({
    nonce: v.string(),
    merchantId: v.id('merchants'),
    userId: v.id('users'),
    expiresAt: v.number(),
  }).index('by_nonce', ['nonce']),

  // ---------- Reference data ----------
  wilayas: defineTable({
    code: v.number(),
    nameAr: v.string(),
    nameFr: v.string(),
    nameEn: v.string(),
  }).index('by_code', ['code']),

  communes: defineTable({
    wilayaCode: v.number(),
    nameAr: v.string(),
    nameFr: v.string(),
    nameEn: v.string(),
    postalCode: v.optional(v.string()),
  }).index('by_wilaya', ['wilayaCode']),

  // ---------- Customers & orders ----------
  customers: defineTable({
    merchantId: v.id('merchants'),
    phone: v.string(), // +213XXXXXXXXX
    name: v.string(),
    ordersCount: v.number(),
    deliveredCount: v.number(),
    returnedCount: v.number(),
    blocked: v.boolean(),
    tags: v.array(v.string()),
  }).index('by_merchant_phone', ['merchantId', 'phone']),

  orders: defineTable({
    merchantId: v.id('merchants'),
    source: orderSourceV,
    storeId: v.optional(v.id('shopifyStores')),
    externalId: v.string(),
    externalName: v.string(),
    sourceUpdatedAt: v.number(),
    customerId: v.optional(v.id('customers')),
    customer: v.object({
      name: v.string(),
      phone: v.optional(v.string()),
      phoneRaw: v.string(),
      phoneValid: v.boolean(),
    }),
    wilayaCode: v.optional(v.number()),
    communeId: v.optional(v.id('communes')),
    communeName: v.optional(v.string()),
    addressLine: v.string(),
    deliveryType: deliveryTypeV,
    note: v.optional(v.string()),
    items: v.array(
      v.object({
        externalLineId: v.string(),
        productId: v.optional(v.string()),
        title: v.string(),
        variant: v.optional(v.string()),
        sku: v.optional(v.string()),
        quantity: v.number(),
        unitPrice: v.number(),
        costPrice: v.optional(v.number()),
      }),
    ),
    shippingFee: v.number(),
    total: v.number(),
    confirmationStatus: confirmationStatusV,
    shippingStatus: shippingStatusV,
    callAttempts: v.number(),
    nextCallAt: v.optional(v.number()),
    lockedBy: v.optional(v.id('users')),
    lockedUntil: v.optional(v.number()),
    assignedTo: v.optional(v.id('users')),
    /** Risk flags set at ingestion: same phone has another open order, or the number is blocked. */
    flags: v.optional(v.array(v.union(v.literal('duplicate'), v.literal('blocked')))),
    duplicateOf: v.optional(v.id('orders')),
    /** Last time a shipping label was printed for this order. */
    labelPrintedAt: v.optional(v.number()),
  })
    .index('by_merchant', ['merchantId'])
    .index('by_merchant_external', ['merchantId', 'source', 'externalId'])
    .index('by_merchant_confirmation', ['merchantId', 'confirmationStatus', 'nextCallAt'])
    .index('by_merchant_confirmation_wilaya', ['merchantId', 'confirmationStatus', 'wilayaCode'])
    .index('by_merchant_assignee', ['merchantId', 'assignedTo', 'confirmationStatus'])
    .index('by_merchant_shipping', ['merchantId', 'shippingStatus'])
    .index('by_merchant_phone', ['merchantId', 'customer.phone']),

  orderEvents: defineTable({
    merchantId: v.id('merchants'),
    orderId: v.id('orders'),
    actorId: v.optional(v.id('users')),
    type: v.string(),
    data: v.string(),
  }).index('by_order', ['orderId']),

  callAttempts: defineTable({
    merchantId: v.id('merchants'),
    orderId: v.id('orders'),
    agentId: v.id('users'),
    outcome: callOutcomeV,
    note: v.optional(v.string()),
    postponedUntil: v.optional(v.number()),
  })
    .index('by_order', ['orderId'])
    .index('by_merchant_agent', ['merchantId', 'agentId']),

  // ---------- Stock ----------
  products: defineTable({
    merchantId: v.id('merchants'),
    name: v.string(),
    /** Normalized (upper-case) and unique per merchant when set; matched against order line SKUs. */
    sku: v.optional(v.string()),
    category: v.optional(v.string()),
    buyPrice: v.number(),
    sellPrice: v.number(),
    quantity: v.number(),
    lowStockAt: v.number(),
    imageId: v.optional(v.id('_storage')),
  })
    .index('by_merchant', ['merchantId'])
    .index('by_merchant_sku', ['merchantId', 'sku']),

  stockMovements: defineTable({
    merchantId: v.id('merchants'),
    productId: v.id('products'),
    delta: v.number(),
    quantityAfter: v.number(),
    reason: v.union(
      v.literal('initial'),
      v.literal('restock'),
      v.literal('adjust'),
      v.literal('order'),
      v.literal('return'),
      v.literal('import'),
      v.literal('damaged'),
    ),
    actorId: v.optional(v.id('users')),
    orderId: v.optional(v.id('orders')),
    note: v.optional(v.string()),
  })
    .index('by_product', ['productId'])
    .index('by_merchant', ['merchantId'])
    .index('by_order', ['orderId']),

  // ---------- Carriers & tracking ----------
  carrierAccounts: defineTable({
    merchantId: v.id('merchants'),
    carrier: carrierV,
    credentials: encryptedV,
    status: v.union(v.literal('active'), v.literal('invalid')),
  }).index('by_merchant_carrier', ['merchantId', 'carrier']),

  shipments: defineTable({
    merchantId: v.id('merchants'),
    orderId: v.id('orders'),
    carrier: carrierV,
    trackingId: v.string(),
    trackingSource: v.union(v.literal('manual'), v.literal('shopify_fulfillment'), v.literal('carrier_api')),
    rawStatus: v.optional(v.string()),
    status: shippingStatusV,
    lastStatusChangeAt: v.number(),
    lastCheckedAt: v.optional(v.number()),
    nextCheckAt: v.optional(v.number()), // undefined = no more polling
    consecutiveFailures: v.number(),
    lastError: v.optional(v.string()),
    stalledAlerted: v.optional(v.boolean()),
    // What the carrier actually charged for this parcel, when its API reports it.
    carrierFee: v.optional(v.number()),
  })
    .index('by_order', ['orderId'])
    .index('by_carrier_tracking', ['carrier', 'trackingId'])
    .index('by_next_check', ['nextCheckAt'])
    .index('by_merchant', ['merchantId'])
    .index('by_status_change', ['status', 'lastStatusChangeAt']),

  // Price list read from the carrier API, one document per merchant and carrier.
  carrierFees: defineTable({
    merchantId: v.id('merchants'),
    carrier: carrierV,
    fees: v.array(
      v.object({ wilayaCode: v.number(), home: v.union(v.number(), v.null()), stopdesk: v.union(v.number(), v.null()), returnFee: v.union(v.number(), v.null()) }),
    ),
    fetchedAt: v.number(),
    lastError: v.optional(v.string()),
  }).index('by_merchant_carrier', ['merchantId', 'carrier']),

  shipmentEvents: defineTable({
    shipmentId: v.id('shipments'),
    rawStatus: v.string(),
    status: shippingStatusV,
    occurredAt: v.number(),
    location: v.optional(v.string()),
  }).index('by_shipment', ['shipmentId']),

  alerts: defineTable({
    merchantId: v.id('merchants'),
    shipmentId: v.optional(v.id('shipments')),
    orderId: v.optional(v.id('orders')),
    type: v.union(v.literal('returned'), v.literal('failed'), v.literal('stalled')),
    seenAt: v.optional(v.number()),
  }).index('by_merchant_unseen', ['merchantId', 'seenAt']),

  // ---------- Notifications ----------
  notifications: defineTable({
    merchantId: v.id('merchants'),
    orderId: v.optional(v.id('orders')),
    channel: v.union(v.literal('sms'), v.literal('whatsapp')),
    provider: v.string(),
    to: v.string(),
    template: v.string(),
    status: v.union(v.literal('queued'), v.literal('sent'), v.literal('failed')),
    attempts: v.number(),
    error: v.optional(v.string()),
    text: v.optional(v.string()),
  }).index('by_merchant', ['merchantId']),
});

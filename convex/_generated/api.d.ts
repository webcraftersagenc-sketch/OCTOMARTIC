/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as admin from "../admin.js";
import type * as alerts from "../alerts.js";
import type * as auth from "../auth.js";
import type * as billing from "../billing.js";
import type * as carrierAccounts from "../carrierAccounts.js";
import type * as carrierFees from "../carrierFees.js";
import type * as carrierImport from "../carrierImport.js";
import type * as carrierUpload from "../carrierUpload.js";
import type * as crons from "../crons.js";
import type * as emailVerification from "../emailVerification.js";
import type * as finance from "../finance.js";
import type * as google from "../google.js";
import type * as googleOAuth from "../googleOAuth.js";
import type * as http from "../http.js";
import type * as labels from "../labels.js";
import type * as lib_access from "../lib/access.js";
import type * as lib_admin from "../lib/admin.js";
import type * as lib_adminEmail from "../lib/adminEmail.js";
import type * as lib_deleteStore from "../lib/deleteStore.js";
import type * as lib_email from "../lib/email.js";
import type * as lib_env from "../lib/env.js";
import type * as lib_verification from "../lib/verification.js";
import type * as members from "../members.js";
import type * as merchants from "../merchants.js";
import type * as notifications from "../notifications.js";
import type * as orders_ingest from "../orders/ingest.js";
import type * as orders_mutations from "../orders/mutations.js";
import type * as orders_queries from "../orders/queries.js";
import type * as passwordReset from "../passwordReset.js";
import type * as sheets from "../sheets.js";
import type * as shopify_oauth from "../shopify/oauth.js";
import type * as shopify_stores from "../shopify/stores.js";
import type * as shopify_webhooks from "../shopify/webhooks.js";
import type * as stats from "../stats.js";
import type * as stock from "../stock.js";
import type * as tracking from "../tracking.js";
import type * as users from "../users.js";
import type * as validators from "../validators.js";
import type * as wilayas from "../wilayas.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  admin: typeof admin;
  alerts: typeof alerts;
  auth: typeof auth;
  billing: typeof billing;
  carrierAccounts: typeof carrierAccounts;
  carrierFees: typeof carrierFees;
  carrierImport: typeof carrierImport;
  carrierUpload: typeof carrierUpload;
  crons: typeof crons;
  emailVerification: typeof emailVerification;
  finance: typeof finance;
  google: typeof google;
  googleOAuth: typeof googleOAuth;
  http: typeof http;
  labels: typeof labels;
  "lib/access": typeof lib_access;
  "lib/admin": typeof lib_admin;
  "lib/adminEmail": typeof lib_adminEmail;
  "lib/deleteStore": typeof lib_deleteStore;
  "lib/email": typeof lib_email;
  "lib/env": typeof lib_env;
  "lib/verification": typeof lib_verification;
  members: typeof members;
  merchants: typeof merchants;
  notifications: typeof notifications;
  "orders/ingest": typeof orders_ingest;
  "orders/mutations": typeof orders_mutations;
  "orders/queries": typeof orders_queries;
  passwordReset: typeof passwordReset;
  sheets: typeof sheets;
  "shopify/oauth": typeof shopify_oauth;
  "shopify/stores": typeof shopify_stores;
  "shopify/webhooks": typeof shopify_webhooks;
  stats: typeof stats;
  stock: typeof stock;
  tracking: typeof tracking;
  users: typeof users;
  validators: typeof validators;
  wilayas: typeof wilayas;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  auth: import("@convex-dev/auth/_generated/component.js").ComponentApi<"auth">;
  authPassword: import("@convex-dev/auth/components/password/_generated/component.js").ComponentApi<"authPassword">;
  authUsername: import("@convex-dev/auth/components/username/_generated/component.js").ComponentApi<"authUsername">;
};

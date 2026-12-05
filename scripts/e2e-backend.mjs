/**
 * End-to-end smoke test against a running Convex deployment (local or dev).
 *   npx convex dev            # in another terminal
 *   node scripts/e2e-backend.mjs
 * Needs SHOPIFY_API_SECRET to match the deployment's env (default: local-test-shopify-secret).
 */
import { createHmac, randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { ConvexHttpClient } from 'convex/browser';
import { anyApi } from 'convex/server';

const env = Object.fromEntries(
  readFileSync('.env.local', 'utf8')
    .split('\n')
    .filter((l) => l.includes('=') && !l.startsWith('#'))
    .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]),
);
const URL_ = env.VITE_CONVEX_URL;
const SITE = env.VITE_CONVEX_SITE_URL;
const SECRET = process.env.SHOPIFY_API_SECRET ?? 'local-test-shopify-secret';
const api = anyApi;
const run = (fn, args) =>
  JSON.parse(execFileSync(process.execPath, ['node_modules/convex/bin/main.js', 'run', fn, JSON.stringify(args)], { encoding: 'utf8' }).trim() || 'null');

let failures = 0;
const check = (name, cond, extra) => {
  console.log(`${cond ? '✔' : '✘'} ${name}${cond || extra === undefined ? '' : ` → ${JSON.stringify(extra)}`}`);
  if (!cond) failures++;
};
const expectError = async (name, p, code) => {
  try {
    await p;
    check(name, false, 'no error');
  } catch (e) {
    const got = e?.data?.code ?? e?.message;
    check(name, String(got).includes(code), got);
  }
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rnd = () => randomBytes(4).toString('hex');

async function signUp(label) {
  const client = new ConvexHttpClient(URL_);
  const email = `${label}-${rnd()}@test.dz`;
  const res = await client.mutation(api.auth.signUpWithUsernamePassword, { username: email, password: 'Str0ng-pass-123' });
  if (res.status !== 'complete') throw new Error(`signup failed: ${JSON.stringify(res)}`);
  client.setAuth(res.tokens.accessToken);
  return { client, email, userId: res.tokens.userId };
}

async function webhook(topic, shop, body, { id = rnd(), secret = SECRET } = {}) {
  const raw = JSON.stringify(body);
  const res = await fetch(`${SITE}/shopify/webhooks`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Shopify-Topic': topic,
      'X-Shopify-Shop-Domain': shop,
      'X-Shopify-Webhook-Id': id,
      'X-Shopify-Hmac-Sha256': createHmac('sha256', secret).update(raw).digest('base64'),
    },
    body: raw,
  });
  return { status: res.status, text: await res.text(), id };
}

const shopifyOrder = (id, updatedAt, overrides = {}) => ({
  id,
  name: `#${1000 + (id % 1000)}`,
  updated_at: updatedAt,
  total_price: '5400.00',
  shipping_address: { first_name: 'Amine', last_name: 'B', phone: '0551 23 45 67', address1: 'Cité 200 logements', city: 'Bab Ezzouar', province: '16 - Alger' },
  shipping_lines: [{ title: 'Livraison à domicile', price: '400.00' }],
  line_items: [{ id: 11, title: 'Montre', quantity: 2, price: '2500.00' }],
  ...overrides,
});

// ---------------------------------------------------------------- onboarding
const owner = await signUp('owner');
const store = `e2e${rnd()}`;
await owner.client.mutation(api.merchants.createMerchant, { store, email: owner.email, firstName: 'Owner', lastName: 'E2E', phone: '0661000000' });
const me = await owner.client.query(api.users.me, {});
check('owner has merchant + owner role', me?.merchant?.slug === store && me.role === 'owner', me);
await expectError('duplicate store slug rejected', (await signUp('dup')).client.mutation(api.merchants.createMerchant, { store, email: 'x@y.dz', firstName: 'a', lastName: 'b', phone: '0551000000' }), 'CONFLICT');

// ---------------------------------------------------------------- Shopify webhooks
const shop = `${store}.myshopify.com`;
run('shopify/stores:saveStore', { merchantId: me.merchant._id, shop, scopes: 'read_orders', accessToken: { iv: 'x', ciphertext: 'x', keyVersion: 1 } });

const orderId = Date.now();
const w1 = await webhook('orders/create', shop, shopifyOrder(orderId, '2026-12-05T10:00:00Z'));
check('webhook accepted', w1.status === 200 && w1.text === 'accepted', w1);
const w1dup = await webhook('orders/create', shop, shopifyOrder(orderId, '2026-12-05T10:00:00Z'), { id: w1.id });
check('same webhook id deduplicated', w1dup.text === 'duplicate', w1dup);
const bad = await webhook('orders/create', shop, shopifyOrder(orderId, '2026-12-05T10:00:00Z'), { secret: 'wrong' });
check('bad HMAC → 401', bad.status === 401, bad);
await webhook('orders/create', shop, shopifyOrder(orderId, '2026-12-05T10:00:00Z')); // new webhook id, same order
await sleep(1500);

let list = await owner.client.query(api.orders.queries.list, { paginationOpts: { numItems: 20, cursor: null } });
check('order ingested exactly once', list.page.length === 1, list.page.length);
const o1 = list.page[0];
check('phone normalized, wilaya matched', o1?.customer.phone === '+213551234567' && o1.wilayaCode === 16 && o1.total === 5400, o1?.customer);

await webhook('orders/updated', shop, shopifyOrder(orderId, '2026-12-05T11:00:00Z', { total_price: '7900.00' }));
await webhook('orders/updated', shop, shopifyOrder(orderId, '2026-12-05T09:00:00Z', { total_price: '1.00' }));
await sleep(1500);
let detail = await owner.client.query(api.orders.queries.get, { orderId: o1._id });
check('newer update applied, older ignored', detail.order.total === 7900, detail.order.total);

// ---------------------------------------------------------------- calls & retry limit
await owner.client.mutation(api.orders.mutations.claim, { orderId: o1._id });
let r;
for (let i = 1; i <= 3; i++) r = await owner.client.mutation(api.orders.mutations.logCall, { orderId: o1._id, outcome: i === 2 ? 'busy' : 'no_answer', note: `try ${i}` });
detail = await owner.client.query(api.orders.queries.get, { orderId: o1._id });
check('3 attempts logged, auto-retry stopped', detail.calls.length === 3 && r.maxReached && detail.order.nextCallAt === undefined, { calls: detail.calls.length, r });
await owner.client.mutation(api.orders.mutations.logCall, { orderId: o1._id, outcome: 'confirmed', note: 'ok' });
detail = await owner.client.query(api.orders.queries.get, { orderId: o1._id });
check('order confirmed after 4th call', detail.order.confirmationStatus === 'confirmed', detail.order.confirmationStatus);
await expectError('cannot call a closed order', owner.client.mutation(api.orders.mutations.logCall, { orderId: o1._id, outcome: 'cancelled' }), 'CONFLICT');

// ---------------------------------------------------------------- edit
const manualId = await owner.client.mutation(api.orders.mutations.createManual, {
  customerName: 'Sara', phone: '0770112233', wilayaCode: 19, addressLine: 'El Eulma', deliveryType: 'stopdesk', product: 'Sac', quantity: 1, unitPrice: 3000, shippingFee: 500,
});
await expectError('postpone requires a future time', owner.client.mutation(api.orders.mutations.logCall, { orderId: manualId, outcome: 'postponed' }), 'INVALID_INPUT');
await owner.client.mutation(api.orders.mutations.edit, { orderId: manualId, quantities: [{ externalLineId: '1', quantity: 3 }], addressLine: 'Centre ville' });
detail = await owner.client.query(api.orders.queries.get, { orderId: manualId });
check('edit recalculates total and logs diff', detail.order.total === 9500 && detail.events.some((e) => e.type === 'edited'), detail.order.total);
await expectError('invalid phone rejected on edit', owner.client.mutation(api.orders.mutations.edit, { orderId: manualId, phone: '021234567' }), 'INVALID_INPUT');

// ---------------------------------------------------------------- tenant isolation
const other = await signUp('other');
await other.client.mutation(api.merchants.createMerchant, { store: `o${rnd()}`, email: other.email, firstName: 'O', lastName: 'T', phone: '0662000000' });
await expectError('other merchant cannot read order', other.client.query(api.orders.queries.get, { orderId: o1._id }), 'NOT_FOUND');
await expectError('other merchant cannot call order', other.client.mutation(api.orders.mutations.logCall, { orderId: manualId, outcome: 'confirmed' }), 'NOT_FOUND');
const otherList = await other.client.query(api.orders.queries.list, { paginationOpts: { numItems: 20, cursor: null } });
check('other merchant sees no orders', otherList.page.length === 0, otherList.page.length);
await expectError('signed-out user rejected', new ConvexHttpClient(URL_).query(api.orders.queries.counts, {}), 'UNAUTHENTICATED');

// ---------------------------------------------------------------- roles & invitations
const { token } = await owner.client.action(api.members.invite, { email: 'sara.agent@test.dz', role: 'agent' });
const agent = await signUp('agent');
await agent.client.mutation(api.members.acceptInvitation, { token });
const agentMe = await agent.client.query(api.users.me, {});
check('agent joined merchant with agent role', agentMe.merchant?._id === me.merchant._id && agentMe.role === 'agent', agentMe);
await expectError('invitation is single-use', (await signUp('late')).client.mutation(api.members.acceptInvitation, { token }), 'NOT_FOUND');
const members = await owner.client.query(api.members.list, {});
const ownerMembership = members.find((m) => m.role === 'owner');
await expectError('agent cannot change roles', agent.client.mutation(api.members.changeRole, { membershipId: ownerMembership.membershipId, role: 'agent' }), 'FORBIDDEN');
await expectError('agent cannot assign orders', agent.client.mutation(api.orders.mutations.assign, { orderIds: [manualId], userId: agent.userId }), 'FORBIDDEN');
await agent.client.mutation(api.orders.mutations.claim, { orderId: manualId });
await expectError('locked order blocks other agents', owner.client.mutation(api.orders.mutations.logCall, { orderId: manualId, outcome: 'confirmed' }), 'LOCKED');
await agent.client.mutation(api.orders.mutations.logCall, { orderId: manualId, outcome: 'confirmed' });
check('agent can confirm orders', (await owner.client.query(api.orders.queries.get, { orderId: manualId })).order.confirmationStatus === 'confirmed');

// ---------------------------------------------------------------- tracking
const shipmentId = await owner.client.mutation(api.tracking.addTracking, { orderId: manualId, carrier: 'yalidine', trackingId: 'yal-E2E123' });
await expectError('only one shipment per order', owner.client.mutation(api.tracking.addTracking, { orderId: manualId, carrier: 'yalidine', trackingId: 'yal-OTHER1' }), 'CONFLICT');
await sleep(1500);
let ship = (await owner.client.query(api.tracking.list, { paginationOpts: { numItems: 10, cursor: null } })).page.find((x) => x.shipment._id === shipmentId);
check('poll without credentials backs off', ship.shipment.lastError === 'no_active_credentials' && ship.shipment.consecutiveFailures >= 1, ship.shipment);
run('tracking:applyResult', { shipmentId, rawStatus: 'Sorti en livraison' });
run('tracking:applyResult', { shipmentId, rawStatus: 'Livré' });
detail = await owner.client.query(api.orders.queries.get, { orderId: manualId });
ship = detail.shipment;
check('Yalidine "Livré" → delivered, polling stopped', detail.order.shippingStatus === 'delivered' && ship.nextCheckAt === undefined, { s: detail.order.shippingStatus, n: ship.nextCheckAt });
check('customer delivered count updated', detail.customer?.deliveredCount === 1, detail.customer);

// fulfillment webhook creates a shipment for the Shopify order
await webhook('fulfillments/create', shop, { order_id: orderId, tracking_number: 'yal-FULL01', tracking_company: 'Yalidine' });
await sleep(1500);
detail = await owner.client.query(api.orders.queries.get, { orderId: o1._id });
check('fulfillment webhook attached tracking', detail.shipment?.trackingId === 'yal-FULL01' && detail.shipment.trackingSource === 'shopify_fulfillment', detail.shipment);

// returned → alert
const returnedOrder = await owner.client.mutation(api.orders.mutations.createManual, {
  customerName: 'Ali', phone: '0550998877', wilayaCode: 31, addressLine: 'Oran', deliveryType: 'home', product: 'Sac', quantity: 1, unitPrice: 2000, shippingFee: 400,
});
await owner.client.mutation(api.orders.mutations.logCall, { orderId: returnedOrder, outcome: 'confirmed' });
const s2 = await owner.client.mutation(api.tracking.addTracking, { orderId: returnedOrder, carrier: 'yalidine', trackingId: 'yal-RET001' });
run('tracking:applyResult', { shipmentId: s2, rawStatus: 'Retourné au vendeur' });
const alerts = await owner.client.query(api.alerts.unseen, {});
check('returned shipment raises alert', alerts.some((a) => a.type === 'returned'), alerts);

// ---------------------------------------------------------------- notifications & stats
const stats = await owner.client.query(api.stats.summary, { from: 0, to: Date.now() + 1000 });
check('stats count orders and rates', stats.total === 3 && stats.confirmation.confirmed === 3 && stats.deliveryRate === 0.5, stats);

// ---------------------------------------------------------------- duplicates & block list (second merchant, keeps stats above intact)
const dupArgs = { customerName: 'Nadia', phone: '0661445566', wilayaCode: 16, addressLine: 'Alger', deliveryType: 'home', product: 'Robe', quantity: 1, unitPrice: 4000, shippingFee: 500 };
const firstDup = await other.client.mutation(api.orders.mutations.createManual, dupArgs);
let dupDetail = await other.client.query(api.orders.queries.get, { orderId: firstDup });
check('first order from a number is not flagged', !dupDetail.order.flags?.length, dupDetail.order.flags);
const secondDup = await other.client.mutation(api.orders.mutations.createManual, { ...dupArgs, phone: '+213661445566' });
dupDetail = await other.client.query(api.orders.queries.get, { orderId: secondDup });
check('second open order from same number flagged duplicate', dupDetail.order.flags?.includes('duplicate') && dupDetail.duplicateOf?._id === firstDup, dupDetail.order.flags);
await other.client.mutation(api.orders.mutations.setCustomerBlocked, { orderId: secondDup, blocked: true });
const thirdDup = await other.client.mutation(api.orders.mutations.createManual, dupArgs);
dupDetail = await other.client.query(api.orders.queries.get, { orderId: thirdDup });
check('orders from a blocked number are flagged blocked', dupDetail.order.flags?.includes('blocked') && dupDetail.customer?.blocked === true, dupDetail.order.flags);
await expectError('owner of another store cannot block', owner.client.mutation(api.orders.mutations.setCustomerBlocked, { orderId: thirdDup, blocked: false }), 'NOT_FOUND');

console.log(failures === 0 ? '\nALL CHECKS PASSED' : `\n${failures} CHECK(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);

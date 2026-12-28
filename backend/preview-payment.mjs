// A trusted server-side test-store adapter is required. No default network
// fallback: the installed checkout SDK alone cannot verify a settled order.
export function previewStore(request, env) {
  const store = env.PREVIEW_WAFFO;
  const origin = new URL(request.url).origin;
  if (env.SHIPSITE_ENVIRONMENT !== 'preview' || !store || store.mode !== 'test' ||
      !env.SHIPSITE_PROJECT_ID || store.project !== env.SHIPSITE_PROJECT_ID ||
      !env.WAFFO_STORE_ID || store.id !== env.WAFFO_STORE_ID ||
      !origin.startsWith('https://') || origin.endsWith('.shipsite-preview.dev') ||
      origin !== store.verifiedOrigin || typeof store.lookup !== 'function' ||
      typeof store.create !== 'function' || !store.testerId) return null;
  return store;
}

export function settledMatch(saved, payment) {
  if (!payment || payment.status !== 'completed' || payment.refunded !== false ||
      payment.discountCents !== 0 || payment.chargedCents !== saved.cents ||
      typeof payment.orderId !== 'string' || !payment.orderId.trim() ||
      payment.orderId === saved.session || !saved.session || !saved.reference) return false;
  return ['reference','session','buyer','store','project','mode','product','tier',
    'interval','currency','cents'].every(key => saved[key] != null && saved[key] === payment[key]);
}

const prices = {
  pro: ['month',600,'pro_monthly'],
  'pro-annual': ['year',5900,'pro_annual'],
  'template-pack': ['none',900,'template_pack']
};
export function productFor(store,tier) {
  if (!Object.hasOwn(prices,tier)) return null;
  const [interval,cents] = prices[tier];
  const matches = store.products.filter(p => p.active === true && p.tier === tier && p.id &&
    p.project === store.project && p.store === store.id && p.mode === 'test' &&
    p.interval === interval && p.cents === cents && p.currency === 'USD');
  return matches.length === 1 ? matches[0] : null;
}

export async function begin(db, store, user, product) {
  const reference = crypto.randomUUID();
  const buyer = user.userId;
  const {tier,interval,cents,currency} = product;
  await db.batch([
    db.prepare("INSERT INTO orders(id,user_id,plan_id,status,created_at) VALUES(?,?,?,'pending',?)")
      .bind(reference,buyer,tier,Date.now()),
    db.prepare(`INSERT INTO preview_checkouts(reference,project,store,mode,product,interval,amount_cents,currency)
      VALUES(?,?,?,'test',?,?,?,?)`).bind(reference,store.project,store.id,product.id,interval,cents,currency)
  ]);
  const successUrl = `${store.verifiedOrigin}/api/pay/return?reference=${reference}`;
  const result = await store.create({product,reference,buyer,successUrl});
  if (!result.session || result.reference !== reference || new URL(result.url).protocol !== 'https:') throw Error('Invalid session');
  await db.prepare('UPDATE orders SET provider_ref=? WHERE id=?').bind(result.session,reference).run();
  return result.url;
}

export async function reconcile(db,store,buyer,reference,event) {
  if (!reference || buyer !== store.testerId) return false;
  const saved = await db.prepare(`SELECT c.*,amount_cents AS cents,user_id AS buyer,plan_id AS tier,provider_ref AS session
    FROM preview_checkouts c JOIN orders o ON o.id=c.reference
    WHERE reference=? AND user_id=? AND status='pending' AND project=? AND store=?`)
    .bind(reference,buyer,store.project,store.id).first();
  if (!saved?.session || productFor(store,saved.tier)?.id !== saved.product) return false;
  const payment = await store.lookup(saved.session);
  if (!settledMatch(saved,payment) || (event && !event(payment))) return false;
  const tier = prices[saved.tier][2];
  // D1 batches roll back together. Only the winning transition carries this nonce.
  const nonce = crypto.randomUUID();
  await db.batch([
    db.prepare(`UPDATE preview_checkouts SET settled_order=?, grant_nonce=? WHERE reference=? AND settled_order IS NULL`)
      .bind(payment.orderId,nonce,reference),
    db.prepare(`UPDATE orders SET status='paid' WHERE id=? AND status='pending' AND EXISTS
      (SELECT 1 FROM preview_checkouts WHERE reference=? AND grant_nonce=?)`).bind(reference,reference,nonce),
    db.prepare(`UPDATE users SET tier=? WHERE google_sub=? AND EXISTS
      (SELECT 1 FROM preview_checkouts WHERE reference=? AND grant_nonce=?)`).bind(tier,buyer,reference,nonce)
  ]);
  return true;
}

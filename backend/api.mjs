import {previewStore, productFor, begin, reconcile} from "./preview-payment.mjs";
// backend/api.mjs — Time Blocking Planner's own API routes.
// The planner itself never calls the server; these routes exist for the contact
// form, Waffo checkout, cloud-synced plans (signed-in only) and the auth-bridge
// fallbacks (served only while the Google bridge is unbound). Contract:
// .shipsite/plan/backend-contract.md.
import { WaffoPancake, verifyWebhook } from "@waffo/pancake-ts";

const SESSION_COOKIE = "shipsite_session";

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

const redirect = (location, status = 302) =>
  new Response(null, { status, headers: { location, "cache-control": "no-store" } });

function readCookie(request, name) {
  const header = request.headers.get("cookie") || "";
  for (const part of header.split(/;\s*/)) {
    const eq = part.indexOf("=");
    if (eq > 0 && part.slice(0, eq).trim() === name) return part.slice(eq + 1).trim();
  }
  return null;
}

async function sha256Hex(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function wantsHtml(request) {
  const accept = request.headers.get("accept") || "";
  return accept.includes("text/html");
}

function clientIp(request) {
  return request.headers.get("cf-connecting-ip") || "unknown";
}

/** Current session user, read from the auth kit's D1 tables (lib/shipsite-auth.mjs). */
async function currentUser(request, env) {
  const token = readCookie(request, SESSION_COOKIE);
  if (!token || !/^[A-Za-z0-9_-]{16,128}$/.test(token) || !env.DB) return null;
  try {
    const tokenHash = await sha256Hex(token);
    const row = await env.DB.prepare(
      "SELECT id, user_sub, user_email, expires_at FROM shipsite_sessions WHERE token_hash=? LIMIT 1"
    )
      .bind(tokenHash)
      .first();
    if (!row) return null;
    const raw = row.expires_at;
    let ms = typeof raw === "number" ? raw : Date.parse(String(raw || ""));
    if (typeof raw === "number" && ms < 1e12) ms *= 1000;
    if (!Number.isFinite(ms) || ms <= Date.now()) return null;
    return { sessionId: row.id, userId: row.user_sub, email: row.user_email };
  } catch {
    return null;
  }
}

/** The caller's entitlement tier: users.tier is the grant record of truth. */
async function currentTier(env, user) {
  if (!user) return "free";
  try {
    const row = await env.DB.prepare("SELECT tier FROM users WHERE google_sub=? LIMIT 1")
      .bind(user.userId)
      .first();
    if (row && row.tier && row.tier !== "free") return String(row.tier);
  } catch { /* fall through */ }
  try {
    const row = await env.DB.prepare(
      "SELECT tier FROM shipsite_plans WHERE client_ref=? AND status='active' ORDER BY current_period_end DESC LIMIT 1"
    )
      .bind(user.sessionId)
      .first();
    if (row && row.tier) return String(row.tier);
  } catch { /* fall through */ }
  return "free";
}

async function catalogRow(env, planId) {
  if (!env.DB || !planId) return null;
  try {
    return await env.DB.prepare("SELECT * FROM plans_catalog WHERE id=? LIMIT 1").bind(planId).first();
  } catch {
    return null;
  }
}

async function savedPlanLimit(env, tier) {
  try {
    const row = await env.DB.prepare("SELECT saved_plans_limit FROM plans_catalog WHERE id=? LIMIT 1")
      .bind(tier)
      .first();
    if (row && Number.isFinite(Number(row.saved_plans_limit))) return Number(row.saved_plans_limit);
  } catch { /* fall through */ }
  return tier === "free" || tier === "template_pack" ? 3 : 100;
}

/** Fixed-window counter in D1. Returns true while the caller is under the limit. */
async function allowRequest(env, key, limit, windowMs) {
  if (!env.DB) return true;
  const now = Date.now();
  try {
    await env.DB.prepare(
      "INSERT INTO rate_limits (key, window_start, count) VALUES (?, ?, 1) " +
        "ON CONFLICT(key) DO UPDATE SET " +
        "count = CASE WHEN rate_limits.window_start <= ? THEN 1 ELSE rate_limits.count + 1 END, " +
        "window_start = CASE WHEN rate_limits.window_start <= ? THEN ? ELSE rate_limits.window_start END"
    )
      .bind(key, now, now - windowMs, now - windowMs, now)
      .run();
    const row = await env.DB.prepare("SELECT window_start, count FROM rate_limits WHERE key=?")
      .bind(key)
      .first();
    if (!row) return true;
    if (row.window_start <= now - windowMs) return row.count <= 1;
    return row.count <= limit;
  } catch {
    return true;
  }
}

function paymentEnv(env) {
  const preview = (env.SHIPSITE_ENVIRONMENT || "production") !== "production";
  const merchantId = preview ? env.PAYMENT_TEST_MERCHANT_ID : env.PAYMENT_MERCHANT_ID;
  const privateKey = preview ? env.PAYMENT_TEST_PRIVATE_KEY : env.PAYMENT_PRIVATE_KEY;
  return {
    preview,
    merchantId,
    privateKey,
    ready: Boolean(merchantId && privateKey),
    client: () => new WaffoPancake({ merchantId, privateKey }),
  };
}

/**
 * One idempotent grant, keyed by this site's order id. Called from the webhook
 * (production) and from /api/pay/return's server-side recheck. Leaves pending,
 * mismatched or already-granted orders alone.
 */
async function grantEntitlement(env, orderId, tier, userId, email) {
  if (!env.DB || !orderId || !tier) return false;
  const order = await env.DB.prepare("SELECT id, user_id, plan_id, status FROM orders WHERE id=? LIMIT 1")
    .bind(orderId)
    .first();
  if (!order || order.status === "succeeded") return false;
  const effectiveTier = tier || order.plan_id;
  const effectiveUser = userId || order.user_id;
  if (!effectiveUser) return false;
  await env.DB.batch([
    env.DB.prepare("UPDATE orders SET status='succeeded' WHERE id=?").bind(orderId),
    env.DB.prepare(
      "INSERT INTO users (id, email, google_sub, tier, created_at) VALUES (?, ?, ?, ?, ?) " +
        "ON CONFLICT(google_sub) DO UPDATE SET tier=excluded.tier"
    ).bind(crypto.randomUUID(), email || effectiveUser, effectiveUser, effectiveTier, Date.now()),
    env.DB.prepare(
      "INSERT INTO shipsite_plans (id, client_ref, tier, status, current_period_end, order_id, created_at) " +
        "VALUES (?, ?, ?, 'active', NULL, ?, ?)"
    ).bind(crypto.randomUUID().replace(/-/g, ""), effectiveUser, effectiveTier, orderId, Date.now()),
  ]);
  return true;
}

/** Called by the auth kit's onUser hook at every sign-in: copy the user's entitlement onto the new session so /api/auth/me sees it. */
export async function syncEntitlementToSession(env, identity) {
  if (!env.DB || !identity || !identity.userSub || !identity.sessionId) return;
  try {
    const row = await env.DB.prepare("SELECT tier FROM users WHERE google_sub=? LIMIT 1")
      .bind(identity.userSub)
      .first();
    if (!row || !row.tier || row.tier === "free") return;
    await env.DB.prepare("DELETE FROM shipsite_plans WHERE client_ref=?").bind(identity.sessionId).run();
    await env.DB.prepare(
      "INSERT INTO shipsite_plans (id, client_ref, tier, status, current_period_end, order_id, created_at) " +
        "VALUES (?, ?, ?, 'active', NULL, NULL, ?)"
    )
      .bind(crypto.randomUUID().replace(/-/g, ""), identity.sessionId, row.tier, Date.now())
      .run();
  } catch { /* profile sync is non-fatal */ }
}

async function handlePlan(request, env) {
  const user = await currentUser(request, env);
  const tier = await currentTier(env, user);
  const savedLimit = await savedPlanLimit(env, tier);
  return json({
    tier,
    saved_plans_limit: savedLimit,
    local_saved_plans_limit: 3,
    templates: tier === "free" ? "3_free_of_library" : "full_library",
  });
}

async function handleCheckout(request, env, url) {
  if (!(await allowRequest(env, "checkout:" + clientIp(request), 5, 60_000))) {
    return json({ error: "rate_limited" }, 429);
  }
  const planId = url.searchParams.get("plan") || "";
  const row = await catalogRow(env, planId);
  if (!row || planId === "free") return json({ error: "unknown_plan" }, 400);
  const pay = paymentEnv(env);
  const productId = row.provider_product_id || null;
  if (!pay.ready || !productId || !env.WAFFO_STORE_ID) return json({ error: "payment_not_connected" }, 503);
  const user = await currentUser(request, env);
  if (!user) {
    // Signed-out: Google sign-in first, then back to this exact plan. While the
    // bridge is unbound the start route answers browsers with a readable page,
    // never raw JSON.
    return redirect(
      "/api/auth/google/start?return_to=" +
        encodeURIComponent("/api/pay/checkout?plan=" + encodeURIComponent(planId))
    );
  }
  const orderId = crypto.randomUUID();
  await env.DB.prepare(
    "INSERT INTO orders (id, user_id, plan_id, status, provider_ref, created_at) VALUES (?, ?, ?, 'pending', NULL, ?)"
  )
    .bind(orderId, user.userId, planId, Date.now())
    .run();
  try {
    const session = await pay.client().checkout.authenticated.create({
      productId,
      currency: "USD",
      buyerIdentity: user.userId,
      buyerEmail: user.email || undefined,
      orderMerchantExternalId: orderId,
      successUrl: url.origin + "/api/pay/return?order=" + orderId,
      metadata: {
        shipsite_project_id: String(env.SHIPSITE_PROJECT_ID || ""),
        shipsite_tier_id: planId,
        order_id: orderId,
      },
      expiresInSeconds: 60 * 60 * 24,
    });
    await env.DB.prepare("UPDATE orders SET provider_ref=? WHERE id=?")
      .bind(session.sessionId, orderId)
      .run();
    return redirect(session.checkoutUrl);
  } catch (error) {
    try { console.warn("checkout_create_failed", String(error && error.message || error).slice(0, 160)); } catch {}
    return json({ error: "provider_error" }, 502);
  }
}

/** Best-effort server-side order recheck: REST getter if the SDK grows one, else GraphQL by our own order reference. */
async function retrieveOrderStatus(client, order) {
  try {
    if (client.orders && typeof client.orders.get === "function") {
      const remote = await client.orders.get({ orderId: order.provider_ref || order.id });
      return String(remote && remote.status || "").toLowerCase();
    }
  } catch { /* fall through */ }
  try {
    const result = await client.graphql({
      query:
        "query OrderByExternal($ext: String!) { order(merchantExternalId: $ext) { id status } }",
      variables: { ext: order.id },
    });
    const node = result && (result.order || (result.data && result.data.order));
    return String(node && node.status || "").toLowerCase();
  } catch {
    return "";
  }
}

async function handleReturn(request, env, url) {
  const orderId = url.searchParams.get("order") || "";
  const providerOrder = url.searchParams.get("order_id") || "";
  const user = await currentUser(request, env);
  if (!env.DB || !orderId) return redirect("/pricing/?payment=processing");
  const order = await env.DB.prepare("SELECT * FROM orders WHERE id=? LIMIT 1").bind(orderId).first();
  if (!order || (user && order.user_id !== user.userId)) return redirect("/pricing/?payment=processing");
  if (providerOrder && providerOrder !== order.provider_ref) {
    await env.DB.prepare("UPDATE orders SET provider_ref=? WHERE id=? AND provider_ref IS NULL")
      .bind(providerOrder, orderId)
      .run();
  }
  if (order.status === "succeeded") return redirect("/pricing/?payment=success");
  const pay = paymentEnv(env);
  if (pay.ready) {
    const status = await retrieveOrderStatus(pay.client(), order);
    if (/paid|succeeded|completed|active|settled/.test(status)) {
      await grantEntitlement(env, orderId, order.plan_id, order.user_id, user && user.email);
      return redirect("/pricing/?payment=success");
    }
    if (/fail|cancel|expired|declined/.test(status)) {
      await env.DB.prepare("UPDATE orders SET status='failed' WHERE id=?").bind(orderId).run();
      return redirect("/pricing/?payment=failed");
    }
  }
  // Still pending: the webhook (production) completes the grant; the plan is kept for a manual retry.
  return redirect("/pricing/?payment=processing");
}

async function handleWebhook(request, env) {
  const raw = await request.text();
  const signature = request.headers.get("x-waffo-signature");
  let event;
  try {
    event = verifyWebhook(raw, signature);
  } catch {
    return json({ error: "bad_signature" }, 400);
  }
  const data = (event && event.data) || {};
  const type = String((event && event.eventType) || "");
  const email = String(data.buyerEmail || "");
  const ourOrderId = String(data.orderMerchantExternalId || "");
  const providerOrderId = String(data.orderId || "");
  try {
    let order = null;
    if (ourOrderId && env.DB) {
      order = await env.DB.prepare("SELECT * FROM orders WHERE id=? LIMIT 1").bind(ourOrderId).first();
    }
    if (order && !await env.DB.prepare('SELECT reference FROM preview_checkouts WHERE reference=?').bind(order.id).first()) {
      if (/^order\.completed$|^subscription\.(activated|payment_succeeded)$/.test(type)) {
        await grantEntitlement(env, order.id, order.plan_id, order.user_id, email);
      } else if (/^refund\.succeeded$/.test(type)) {
        await env.DB.batch([
          env.DB.prepare("UPDATE orders SET status='refunded' WHERE id=?").bind(order.id),
          env.DB.prepare(
            "UPDATE users SET tier='free' WHERE google_sub=? AND NOT EXISTS (SELECT 1 FROM orders WHERE user_id=users.google_sub AND status='succeeded' AND id<>?)"
          ).bind(order.user_id, order.id),
        ]);
      }
    }
  } catch (error) {
    try { console.warn("webhook_grant_failed", String(error && error.message || error).slice(0, 160)); } catch {}
  }
  return json({ ok: true });
}

async function handlePortal(request, env, url) {
  if (!(await allowRequest(env, "portal:" + clientIp(request), 5, 60_000))) {
    return json({ error: "rate_limited" }, 429);
  }
  const user = await currentUser(request, env);
  if (!user) return json({ error: "not_signed_in" }, 401);
  const pay = paymentEnv(env);
  if (!pay.ready || !env.WAFFO_STORE_ID) return json({ error: "payment_not_connected" }, 503);
  try {
    const link = await pay.client().auth.createCustomerPortalLink({
      storeId: env.WAFFO_STORE_ID,
      buyerIdentity: user.userId,
    });
    const portalUrl = link && (link.portalUrl || link.url);
    if (!portalUrl) return json({ error: "provider_error" }, 502);
    return redirect(portalUrl);
  } catch (error) {
    try { console.warn("portal_failed", String(error && error.message || error).slice(0, 160)); } catch {}
    return json({ error: "provider_error" }, 502);
  }
}

async function handlePayStatus(request, env) {
  const pay = paymentEnv(env);
  const products = [];
  if (env.DB) {
    try {
      const { results } = await env.DB.prepare(
        "SELECT id, provider_product_id FROM plans_catalog WHERE provider_product_id IS NOT NULL"
      ).all();
      for (const row of results || []) {
        products.push({ tier: row.id, product: row.provider_product_id });
      }
    } catch { /* probe stays honest about an empty map */ }
  }
  return json({
    keysBound: pay.ready,
    mode: pay.ready ? (pay.preview ? "test" : "live") : "setup",
    project: env.SHIPSITE_PROJECT_ID || null,
    products,
  });
}

async function handlePlansList(request, env) {
  const user = await currentUser(request, env);
  if (!user) return json({ error: "not_signed_in" }, 401);
  const { results } = await env.DB.prepare(
    "SELECT id, name, updated_at FROM synced_plans WHERE user_id=? ORDER BY updated_at DESC LIMIT 200"
  )
    .bind(user.userId)
    .all();
  const plans = (results || []).map((row) => ({
    id: row.id,
    name: row.name,
    updated_at: new Date(Number(row.updated_at)).toISOString(),
  }));
  return json({ plans });
}

async function handlePlanPut(request, env, planId) {
  const user = await currentUser(request, env);
  if (!user) return json({ error: "not_signed_in" }, 401);
  if (!planId || planId.length > 128) return json({ error: "invalid_input" }, 400);
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "invalid_input" }, 400);
  }
  const name = typeof body && body.name === "string" ? body.name.slice(0, 200) : "";
  const data = body && body.data;
  let serialized;
  try {
    serialized = JSON.stringify(data === undefined ? {} : data);
  } catch {
    return json({ error: "invalid_input" }, 400);
  }
  if (!name || !data || typeof data !== "object" || serialized.length > 512 * 1024) {
    return json({ error: "invalid_input" }, 400);
  }
  const existing = await env.DB.prepare("SELECT user_id FROM synced_plans WHERE id=? LIMIT 1")
    .bind(planId)
    .first();
  if (existing && existing.user_id !== user.userId) return json({ error: "conflict" }, 409);
  if (!existing) {
    const tier = await currentTier(env, user);
    const limit = await savedPlanLimit(env, tier);
    const countRow = await env.DB.prepare("SELECT COUNT(*) AS n FROM synced_plans WHERE user_id=?")
      .bind(user.userId)
      .first();
    if (Number(countRow && countRow.n) >= limit) return json({ error: "plan_limit_reached" }, 403);
  }
  await env.DB.prepare(
    "INSERT INTO synced_plans (id, user_id, name, data, updated_at) VALUES (?, ?, ?, ?, ?) " +
      "ON CONFLICT(id) DO UPDATE SET name=excluded.name, data=excluded.data, updated_at=excluded.updated_at"
  )
    .bind(planId, user.userId, name, serialized, Date.now())
    .run();
  return json({ id: planId, saved: true });
}

async function handlePlanDelete(request, env, planId) {
  const user = await currentUser(request, env);
  if (!user) return json({ error: "not_signed_in" }, 401);
  const row = await env.DB.prepare("SELECT user_id FROM synced_plans WHERE id=? LIMIT 1")
    .bind(planId)
    .first();
  if (!row || row.user_id !== user.userId) return json({ error: "not_found" }, 404);
  await env.DB.prepare("DELETE FROM synced_plans WHERE id=?").bind(planId).run();
  return json({ ok: true });
}

async function handleContact(request, env) {
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "invalid_input" }, 400);
  }
  const name = typeof body?.name === "string" ? body.name.trim().slice(0, 200) : "";
  const email = typeof body?.email === "string" ? body.email.trim() : "";
  const message = typeof body?.message === "string" ? body.message.trim() : "";
  if (!email || email.length > 320 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json({ error: "invalid_input" }, 400);
  }
  if (!message || message.length > 5000) return json({ error: "invalid_input" }, 400);
  if (!(await allowRequest(env, "contact:" + clientIp(request), 3, 3_600_000))) {
    return json({ error: "rate_limited" }, 429);
  }
  const id = "msg_" + Array.from(crypto.getRandomValues(new Uint8Array(8)),
    byte => byte.toString(16).padStart(2, "0")).join("");
  const payload = JSON.stringify({ name, email, message });
  try {
    const result = await env.DB.prepare(
      "INSERT INTO shipsite_contact_messages (id, path, payload, created_at) VALUES (?, ?, ?, ?)"
    ).bind(id, "/contact/", payload, new Date().toISOString()).run();
    if (!result.success || result.meta?.changes !== 1) return json({ error: "not_stored" }, 503);
  } catch {
    return json({ error: "not_stored" }, 503);
  }
  return json({ ok: true, stored: true, id });
}

// --- Auth-bridge fallbacks: served only while lib/shipsite-auth.mjs returns null. ---

async function authFallbacks(request, env, url) {
  const path = url.pathname;
  const html = wantsHtml(request);
  if (path === "/api/auth/config") return json({ error: "auth_not_connected" }, 501);
  if (path === "/api/auth/google/start") {
    if (!(await allowRequest(env, "authstart:" + clientIp(request), 10, 60_000))) {
      return json({ error: "rate_limited" }, 429);
    }
    // A visitor who clicks sign-in while the bridge is unbound gets a readable
    // page, never raw JSON.
    if (html) return redirect("/pricing/?payment=signin_unavailable");
    return json({ error: "auth_not_connected" }, 501);
  }
  if (path === "/api/auth/google/callback") return json({ error: "oauth_failed" }, 400);
  if (path === "/api/auth/me") return json({ error: "not_signed_in" }, 401);
  if (path === "/api/auth/logout") {
    const headers = new Headers({ "cache-control": "no-store", "content-type": "application/json; charset=utf-8" });
    headers.append(
      "Set-Cookie",
      `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`
    );
    return new Response(JSON.stringify({ ok: true }), { status: 200, headers });
  }
  return null;
}

export async function handleApi(request, env, _ctx) {
  let url;
  try {
    url = new URL(request.url);
  } catch {
    return null;
  }
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const method = request.method;
  const isGet = method === "GET" || method === "HEAD";

  if (path === "/api/auth/config" || path.startsWith("/api/auth/")) {
    return authFallbacks(request, env, url);
  }
  if (path.startsWith('/api/pay/')) {
    const store = previewStore(request,env);
    if (store) {
      try {
        if (path === '/api/pay/webhook' && method === 'POST') {
          let event;
          try {
            event = verifyWebhook(await request.text(),request.headers.get('x-waffo-signature'),{publicKey:store.publicKey});
          } catch { return json({error:'bad_signature'},400); }
          const d = event.data;
          if (event.mode === 'test' && event.storeId === store.id && event.eventType === 'order.completed' && d?.orderMerchantExternalId) {
            await reconcile(env.DB,store,store.testerId,d.orderMerchantExternalId,p =>
              d.orderId === p.orderId && d.currency === p.currency && d.orderStatus === 'completed' &&
              d.merchantProvidedBuyerIdentity === p.buyer && d.orderMetadata?.shipsite_project_id === p.project &&
              d.orderMetadata?.shipsite_tier_id === p.tier && d.productMetadata?.shipsite_project_id === p.project &&
              d.productMetadata?.shipsite_tier_id === p.tier && d.amount === (p.cents/100).toFixed(2) &&
              d.chargedAmount === d.amount && d.refundedAmount === '0.00');
          }
          return json({ok:true});
        }
        const user = await currentUser(request,env);
        if (user?.userId === store.testerId) {
          const tier = url.searchParams.get('plan');
          const product = productFor(store,tier);
          if (path === '/api/pay/status' && isGet) return json({keysBound:true,ready:!!product,mode:'test',project:store.project,products:product?[product]:[]});
          if (path === '/api/pay/checkout' && method === 'POST' && request.headers.get('origin') === store.verifiedOrigin) {
            if (!product || url.searchParams.get('interval') !== product.interval) return json({error:'invalid_plan'},400);
            return json({url:await begin(env.DB,store,user,product)});
          }
          if (method === 'GET' && (path === '/api/pay/return' || path === '/api/pay/plan')) {
            const ref = url.searchParams.get('reference');
            if (ref) await reconcile(env.DB,store,user.userId,ref);
            else if (path === '/api/pay/plan') {
              const {results} = await env.DB.prepare(`SELECT reference FROM preview_checkouts JOIN orders ON orders.id=reference
                WHERE user_id=? AND status='pending' AND store=? AND project=? ORDER BY created_at DESC LIMIT 3`)
                .bind(user.userId,store.id,store.project).all();
              for (const row of results) await reconcile(env.DB,store,user.userId,row.reference);
            }
            if (path === '/api/pay/return') return Response.redirect(store.verifiedOrigin+'/',303);
          }
        }
      } catch { return json({error:'verification_unavailable'},503); }
    }
    if (path === '/api/pay/checkout') return json({error:'sales_closed'},403);
  }
  if (path === "/api/pay/plan" && isGet) return handlePlan(request, env);
  if (path === "/api/pay/return" && isGet) return handleReturn(request, env, url);
  if (path === "/api/pay/webhook" && method === "POST") return handleWebhook(request, env);
  if (path === "/api/pay/portal" && isGet) return handlePortal(request, env, url);
  if (path === "/api/pay/status" && isGet) return handlePayStatus(request, env);
  if (path === "/api/plans" && isGet) return handlePlansList(request, env);
  if (path.startsWith("/api/plans/")) {
    const planId = decodeURIComponent(path.slice("/api/plans/".length));
    if (method === "PUT") return handlePlanPut(request, env, planId);
    if (method === "DELETE") return handlePlanDelete(request, env, planId);
    return json({ error: "method_not_allowed" }, 405);
  }
  if (path === "/api/_site/contact" && method === "POST") return handleContact(request, env);
  if (path === "/api/_site/events" && method === "POST") return handleEvents(request, env);
  return null;
}

/**
 * The kit's single {name, path, props, sid} event. Aggregate events (empty
 * sid) are stored with no identifiers at all; a consented session's sid is
 * kept so its funnel can be read back. Best-effort: analytics never breaks
 * the page, so a missing table or database still answers success.
 */
async function handleEvents(request, env) {
  let payload;
  try {
    payload = await request.json();
  } catch {
    return json({ error: "bad_json" }, 400);
  }
  const name = typeof payload?.name === "string" && payload.name.trim() ? payload.name.trim().slice(0, 80) : "";
  if (!name) return json({ error: "missing_name" }, 400);
  const path = typeof payload?.path === "string" && payload.path ? payload.path.slice(0, 300) : "/";
  const sid = typeof payload?.sid === "string" && payload.sid ? payload.sid.slice(0, 64) : null;
  const props = {};
  if (payload?.props && typeof payload.props === "object") {
    for (const [key, value] of Object.entries(payload.props)) {
      const kind = typeof value;
      if (kind === "string" || kind === "number" || kind === "boolean") props[String(key).slice(0, 80)] = value;
    }
  }
  if (!sid) {
    delete props.sid;
    delete props.attempt_id;
    delete props.checkout_id;
    delete props.order_id;
  }
  if (env.DB) {
    try {
      await env.DB.prepare("INSERT INTO shipsite_events (name, path, props, sid, created_at) VALUES (?, ?, ?, ?, ?)")
        .bind(name, path, JSON.stringify(props).slice(0, 2000), sid, Date.now())
        .run();
    } catch {
      // Analytics is best-effort; the page must never learn of a store hiccup.
    }
  }
  return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
}

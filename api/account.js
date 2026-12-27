import Stripe from "stripe";
import { randomBytes, createHmac, timingSafeEqual } from "node:crypto";
const enc = (v) => Buffer.from(JSON.stringify(v)).toString("base64url");
const sign = (s, key) =>
  createHmac("sha256", key).update(s).digest("base64url");
export function seal(data, key, ttl = 86400 * 7) {
  const s = enc({ ...data, exp: Date.now() + ttl * 1000 });
  return s + "." + sign(s, key);
}
export function unseal(value, key) {
  try {
    const [s, sig] = value.split(".");
    if (!timingSafeEqual(Buffer.from(sig), Buffer.from(sign(s, key))))
      return null;
    const obj = JSON.parse(Buffer.from(s, "base64url"));
    return obj.exp > Date.now() ? obj : null;
  } catch {
    return null;
  }
}
const cookie = (k, v, age) =>
  "__Host-dsr-" +
  k +
  "=" +
  v +
  "; Max-Age=" +
  age +
  "; Path=/; HttpOnly; SameSite=Lax; Secure";
export async function billing(stripe, env, user, action, plan) {
  const plans = { pro: env.STRIPE_PRO_PRICE, team: env.STRIPE_TEAM_PRICE };
  const id = String(user.id);
  if (!/^\d+$/.test(id)) throw Error("bad user");
  const customers = await stripe.customers.search({
    query: "metadata['dsr_github']:'" + id + "'",
    limit: 1,
  });
  let customer = customers.data[0];
  if (!customer && action === "checkout") {
    customer = await stripe.customers.create(
      { metadata: { dsr_github: id } },
      { idempotencyKey: "dsr-customer-" + id },
    );
  }
  if (!customer) return { plan: "free" };
  const subscriptions = (
    await stripe.subscriptions.list({
      customer: customer.id,
      status: "all",
      limit: 100,
    })
  ).data;
  const active = subscriptions.find(
    (s) =>
      ["active", "trialing"].includes(s.status) &&
      Object.values(plans).includes(s.items.data[0]?.price.id),
  );
  const current = active
    ? Object.keys(plans).find((p) => plans[p] === active.items.data[0].price.id)
    : "free";
  if (
    action === "portal" ||
    (action === "checkout" &&
      subscriptions.some(
        (s) => !["canceled", "incomplete_expired"].includes(s.status),
      ))
  ) {
    const result = await stripe.billingPortal.sessions.create({
      customer: customer.id,
      return_url: env.APP_ORIGIN + "/#account",
    });
    return { url: result.url };
  }
  if (action === "checkout") {
    if (!Object.hasOwn(plans, plan) || !plans[plan]) throw Error("bad price");
    const open = (
      await stripe.checkout.sessions.list({
        customer: customer.id,
        status: "open",
        limit: 5,
      })
    ).data.find((s) => s.mode === "subscription");
    if (open)
      return open.metadata?.plan === plan
        ? { url: open.url }
        : { error: "pending" };
    const session = await stripe.checkout.sessions.create(
      {
        mode: "subscription",
        customer: customer.id,
        line_items: [{ price: plans[plan], quantity: 1 }],
        metadata: { plan },
        client_reference_id: id,
        success_url: env.APP_ORIGIN + "/?billing=success#account",
        cancel_url: env.APP_ORIGIN + "/?billing=cancel#account",
      },
      {
        idempotencyKey:
          "dsr-" + id + "-" + plan + "-" + Math.floor(Date.now() / 120000),
      },
    );
    return { url: session.url };
  }
  return { plan: current };
}
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  const env = process.env;
  const action = req.query.action || "status";
  const key = env.SESSION_SECRET,
    origin = env.APP_ORIGIN;
  const auth = Boolean(
    key?.length >= 32 &&
    /^https:\/\/[a-z0-9.-]+$/i.test(origin) &&
    env.GITHUB_CLIENT_ID &&
    env.GITHUB_CLIENT_SECRET,
  );
  const enabled = Boolean(
    auth &&
    env.STRIPE_PRO_PRICE &&
    env.STRIPE_TEAM_PRICE &&
    (/^sk_test_/.test(env.STRIPE_SECRET_KEY) ||
      (env.ENABLE_LIVE === "true" && /^sk_live_/.test(env.STRIPE_SECRET_KEY))),
  );
  const cookies = Object.fromEntries(
    (req.headers.cookie || "").split(/; */).map((v) => v.split("=")),
  );
  const user = auth && unseal(cookies["__Host-dsr-user"], key);
  const session = {
    auth,
    enabled,
    login: user?.login || null,
    mode: enabled
      ? env.STRIPE_SECRET_KEY.startsWith("sk_test_")
        ? "test"
        : "live"
      : "off",
    plan: "free",
  };
  const post =
    req.method === "POST" &&
    req.headers.origin === origin &&
    req.headers["content-type"]?.startsWith("application/json");
  try {
    if (action === "status" && (!enabled || !user)) return res.json(session);
    if (!auth) return res.status(503).json({ error: "not configured" });
    if (action === "login" && req.method === "GET") {
      const state = randomBytes(32).toString("hex");
      res.setHeader("Set-Cookie", cookie("state", state, 600));
      return res.redirect(
        302,
        "https://github.com/login/oauth/authorize?" +
          new URLSearchParams({
            client_id: env.GITHUB_CLIENT_ID,
            redirect_uri: origin + "/api/account?action=callback",
            state,
          }),
      );
    }
    if (action === "callback" && req.method === "GET") {
      if (
        !req.query.code ||
        !req.query.state ||
        req.query.state !== cookies["__Host-dsr-state"]
      )
        return res.status(400).end();
      const token = await fetch("https://github.com/login/oauth/access_token", {
        method: "POST",
        headers: { Accept: "application/json" },
        body: new URLSearchParams({
          client_id: env.GITHUB_CLIENT_ID,
          client_secret: env.GITHUB_CLIENT_SECRET,
          code: req.query.code,
          redirect_uri: origin + "/api/account?action=callback",
        }),
      }).then((r) => r.json());
      if (!token.access_token) throw Error("auth");
      const profile = await fetch("https://api.github.com/user", {
        headers: { Authorization: "Bearer " + token.access_token },
      }).then((r) => r.json());
      if (!profile.id) throw Error("missing user");
      res.setHeader("Set-Cookie", [
        cookie("state", "", 0),
        cookie(
          "user",
          seal({ id: profile.id, login: profile.login }, key),
          604800,
        ),
      ]);
      return res.redirect(302, origin + "/#account");
    }
    if (!user) return res.status(401).end();
    if (post && action === "logout") {
      res.setHeader("Set-Cookie", cookie("user", "", 0));
      return res.json({ ok: true });
    }
    if (
      !enabled ||
      !(
        action === "status" ||
        (post && ["checkout", "portal", "summary"].includes(action))
      )
    )
      return res.status(403).end();
    const result = await billing(
      new Stripe(env.STRIPE_SECRET_KEY),
      env,
      user,
      action,
      req.body?.plan,
    );
    if (action === "summary") {
      if (result.plan === "free") return res.status(403).end();
      const runs = req.body?.runs;
      if (
        !Array.isArray(runs) ||
        runs.length < 2 ||
        runs.length > (result.plan === "team" ? 100 : 10) ||
        !runs.every((r) =>
          ["time", "issues", "files"].every(
            (field) => Number.isSafeInteger(r[field]) && r[field] >= 0,
          ),
        )
      )
        return res.status(400).end();
      return res.json({
        csv: [
          "timestamp_ms,files,findings,change_since_previous",
          ...runs.map((v, i) =>
            [
              v.time,
              v.files,
              v.issues,
              i ? v.issues - runs[i - 1].issues : 0,
            ].join(","),
          ),
        ].join("\n"),
      });
    }
    return res.json({ ...session, ...result });
  } catch {
    return res
      .status(502)
      .json({ error: "Provider unavailable. Check service configuration." });
  }
}

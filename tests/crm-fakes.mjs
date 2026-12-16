// Stand-ins for Redis and Stripe, shared by tests/crm.test.js and the local
// preview (tests/crm-dev.mjs). Every customer here is made up.

export class FakeRedis {
  constructor(now = () => Date.now()) { this.now = now; this.data = new Map(); this.exp = new Map(); }
  _live(key) {
    const e = this.exp.get(key);
    if (e !== undefined && e <= this.now()) { this.data.delete(key); this.exp.delete(key); }
    return this.data.get(key);
  }
  async get(key) { const v = this._live(key); return v === undefined ? null : v; }
  async set(key, value, opts) {
    if (opts?.nx && this._live(key) !== undefined) return null;
    this.data.set(key, value);
    if (opts?.ex) this.exp.set(key, this.now() + opts.ex * 1000); else this.exp.delete(key);
    return 'OK';
  }
  async del(key) { this.exp.delete(key); return this.data.delete(key) ? 1 : 0; }
  async getdel(key) { const v = await this.get(key); await this.del(key); return v; }
  async incr(key) { const n = (Number(this._live(key)) || 0) + 1; this.data.set(key, n); return n; }
  async expire(key, sec) { if (this.data.has(key)) this.exp.set(key, this.now() + sec * 1000); return 1; }
  async hget(key, field) { const h = this._live(key); return h && field in h ? h[field] : null; }
  async hset(key, patch) { this.data.set(key, { ...(this._live(key) || {}), ...patch }); return Object.keys(patch).length; }
  async hgetall(key) { const h = this._live(key); return h ? { ...h } : null; }
  async hdel(key, field) { const h = this._live(key); if (!h || !(field in h)) return 0; delete h[field]; return 1; }
  async hincrby(key, field, by) { const h = { ...(this._live(key) || {}) }; h[field] = (Number(h[field]) || 0) + by; this.data.set(key, h); return h[field]; }
  async hsetnx(key, field, value) { const h = this._live(key) || {}; if (field in h) return 0; this.data.set(key, { ...h, [field]: value }); return 1; }
  async lpush(key, value) { const l = this._live(key) || []; l.unshift(value); this.data.set(key, l); return l.length; }
  async ltrim(key, from, to) { const l = this._live(key) || []; this.data.set(key, l.slice(from, to + 1)); return 'OK'; }
}

export function fakeSession(i, email, over = {}) {
  return {
    id: `cs_live_${String(i).padStart(4, '0')}`,
    created: 1796000000 + i * 3600,
    payment_status: 'paid',
    livemode: true,
    amount_total: 900,
    currency: 'usd',
    customer_details: { email },
    metadata: {},
    ...over,
  };
}

export const SAMPLE_SESSIONS = [
  fakeSession(1, 'ada@example.com', { metadata: { country: 'US' } }),
  fakeSession(2, 'grace@example.com', { metadata: { platform: 'win', country: 'CA' } }),
  fakeSession(3, 'Ada@Example.com', { metadata: { country: 'US' } }),            // same person, second purchase
  fakeSession(4, 'linus@example.com', { payment_status: 'unpaid' }),             // never paid
  fakeSession(5, 'tester@example.com', { livemode: false }),                     // test mode
  fakeSession(6, 'alan@example.com', { metadata: { country: 'AU' } }),
];

/** A Stripe client that lists the given sessions newest first, `pageSize` at a time. */
export function fakeStripe(sessions, { pageSize = 100, calls = [] } = {}) {
  return {
    calls,
    checkout: {
      sessions: {
        async list(params) {
          calls.push({ ...params });
          let all = sessions.filter((s) => !params.created?.gte || s.created >= params.created.gte)
            .sort((a, b) => b.created - a.created);
          if (params.starting_after) all = all.slice(all.findIndex((s) => s.id === params.starting_after) + 1);
          return { data: all.slice(0, pageSize), has_more: all.length > pageSize };
        },
      },
    },
  };
}

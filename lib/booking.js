import { createHash, randomBytes } from 'node:crypto';

const offer = { amount: 9900, currency: 'usd', durationMinutes: 60, timezone: 'Europe/Brussels' };
const stripeOptions = { apiVersion: '2026-12-16.endive' };
const checkoutWindow = 31 * 60; // Stripe's minimum plus one minute for network latency.
const prefix = 'nogoon:setup:';
const slotKey = slot => prefix + 'slot:' + slot;
const tokenKey = id => prefix + 'id:' + id;
const digest = value => createHash('sha256').update(value).digest('hex');
const keepUntil = slot => Math.floor(Date.parse(slot) / 1000) + 7 * 86400;
const contact = 'support@nogoon.io';
const utc = value => new Date(value).toISOString().replace(/[-:]|\.000/g, '');

export class BookingError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Every UTC hour is bookable for the next 30 days. Local dates, including
// duplicated or skipped clock hours during DST changes, are rendered by the client.
function configuredSlots(now) {
  const hour = 3600000;
  const first = Math.ceil((now + checkoutWindow * 1000) / hour) * hour;
  return Array.from({ length: 30 * 24 }, (_, i) => new Date(first + i * hour).toISOString());
}

// A delayed webhook must never overwrite a later buyer's reservation. A short
// bootstrap lock becomes a durable pending reservation BEFORE exposing the URL.
// Only Stripe can release a pending slot (a clock-based TTL could double-book
// a slow or asynchronous payment). Erase the record one week after the call.
const transition = `
  local value = redis.call('GET', KEYS[1])
  if not value then return 0 end
  local record = cjson.decode(value)
  if record.id ~= ARGV[1] or record.status ~= ARGV[2] then return 0 end
  if ARGV[3] == 'delete' then return redis.call('DEL', KEYS[1]) end
  redis.call('SET', KEYS[1], ARGV[3], 'EXAT', ARGV[4])
  return 1
`;

function calendar(record) {
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Nogoon//Setup//EN', 'BEGIN:VEVENT',
    'UID:' + record.id.slice(0, 32) + '@nogoon.io',
    'DTSTAMP:' + utc(record.createdAt),
    'DTSTART:' + utc(record.slot),
    'DTEND:' + utc(Date.parse(record.slot) + record.durationMinutes * 60000),
    'SUMMARY:Private 1-on-1 setup', 'CLASS:PRIVATE', 'URL:' + record.meetingUrl,
    'LOCATION:' + record.meetingUrl, 'END:VEVENT', 'END:VCALENDAR', '',
  ].join('\r\n');
}

async function notify(record, buyer, { env, redis, send }) {
  if (!env.RESEND_API_KEY || !buyer) throw new Error('Booking contact missing');
  const when = new Date(record.slot).toUTCString();
  const local = new Date(record.slot).toLocaleString('en-GB', {
    timeZone: offer.timezone, dateStyle: 'full', timeStyle: 'short',
  });
  const ics = Buffer.from(calendar(record)).toString('base64');
  // The provider deduplicates concurrent deliveries. Redis also remembers
  // which recipient succeeded beyond Resend's 24-hour idempotency window.
  await Promise.all(['host', 'buyer'].map(async role => {
    const key = prefix + 'mail:' + record.id + ':' + role;
    if (await redis.get(key)) return;
    const host = role === 'host';
    const result = await send('https://api.resend.com/emails', {
      method: 'POST',
      signal: AbortSignal.timeout(6000),
      headers: {
        Authorization: 'Bearer ' + env.RESEND_API_KEY,
        'Content-Type': 'application/json',
        'Idempotency-Key': key,
      },
      body: JSON.stringify({
        from: 'Nogoon <' + contact + '>',
        to: [host ? contact : buyer],
        subject: host ? 'New 1:1 booking · ' + local + ' Brussels' : 'Your private 1:1 is booked',
        text: [
          host ? 'A private Nogoon setup session is booked.' : 'Your private Nogoon setup session is confirmed.',
          when + ' · ' + record.durationMinutes + ' minutes',
          host ? local + ' (Brussels)' : 'Open the attached calendar event to see the time in your time zone.',
          'Video call: ' + record.meetingUrl,
          host ? 'Sign in to Jitsi with Google or GitHub a few minutes early to open the room.' :
            'Your host will open the room. Keep this link private.',
          'Paid once · $99 USD. The method itself is free.',
          host ? 'Booking reference: ' + record.id.slice(0, 12) : 'Questions? Reply to this email.',
        ].join('\n\n'),
        attachments: [{ filename: 'session.ics', content: ics, content_type: 'text/calendar' }],
      }),
    });
    if (!result.ok) throw new Error('Booking delivery failed');
    await redis.set(key, 'sent', { exat: keepUntil(record.slot) });
  }));
}

export function bookings({ redis, stripe, env = process.env, now = Date.now, send = fetch }) {
  const ready = () => redis && stripe && env.STRIPE_WEBHOOK_SECRET && env.RESEND_API_KEY;
  const change = (record, next) => redis.eval(transition, [slotKey(record.slot)],
    [record.id, record.status, next ? JSON.stringify(next) : 'delete', keepUntil(record.slot)]);

  async function retrieve(record, cancel = false) {
    const sessions = stripe.checkout.sessions;
    let session = await sessions.retrieve(record.sessionId, {}, stripeOptions);
    if (cancel && session.status === 'open') {
      try {
        session = await sessions.expire(record.sessionId, {}, {
          ...stripeOptions, idempotencyKey: 'expire-' + record.id,
        });
      } catch {
        // Payment and cancellation may race. Stripe's final state wins.
        session = await sessions.retrieve(record.sessionId, {}, stripeOptions);
        if (session.status === 'open') throw new Error('Checkout is still open');
      }
    }
    if (session.id !== record.sessionId || session.metadata?.booking_id !== record.id) {
      throw new Error('Booking mismatch');
    }
    return session;
  }

  async function availability() {
    const slots = ready() ? configuredSlots(now()) : [];
    if (!slots.length) return { ...offer, slots };
    const records = await redis.mget(...slots.map(slotKey));
    let cleanupBudget = 8; // Bound Stripe requests even after a traffic spike.
    const available = await Promise.all(records.map(async record => {
      if (!record) return true;
      if (record.status !== 'pending' || record.holdUntil > now() || cleanupBudget-- <= 0) return false;
      // Stripe requires at least 30 minutes on creation. End abandoned
      // checkouts after 10 minutes on calendar refresh, only releasing
      // the hold after Stripe has confirmed that payment is impossible.
      try {
        const session = await retrieve(record, true);
        if (session.status === 'expired') return change(record, null);
      } catch { /* Leave unavailable if Stripe can't confirm. */ }
      return false;
    }));
    return { ...offer, slots: slots.filter((_, index) => available[index]) };
  }

  async function start(slot, ip) {
    if (!ready()) throw new BookingError(503, 'Booking unavailable');
    const createdAt = now();
    if (!configuredSlots(createdAt).includes(slot)) throw new BookingError(409, 'Select an available time');
    // Keep an individual client from taking every available slot at once.
    if (ip && ip !== 'unknown') {
      const rateKey = prefix + 'attempts:' + digest(ip + ':' + Math.floor(createdAt / 1800000));
      const count = await redis.incr(rateKey);
      if (count === 1) await redis.expire(rateKey, 3600);
      if (count > 3) throw new BookingError(429, 'Please try again in 30 minutes');
    }
    const token = randomBytes(32).toString('hex');
    const id = digest(token);
    const hold = { id, slot, status: 'starting' };
    if (!await redis.set(slotKey(slot), hold, { nx: true, ex: 120 })) {
      throw new BookingError(409, 'Time already taken');
    }
    let session;
    try {
      const expiresAt = Math.floor(createdAt / 1000) + checkoutWindow;
      const metadata = { kind: 'setup_session', booking_id: id };
      session = await stripe.checkout.sessions.create({
        mode: 'payment',
        integration_identifier: 'nogoon_session_xlcckckd',
        adaptive_pricing: { enabled: false },
        // This endpoint receives checkout.session.completed in production.
        // Keep cards and eligible card wallets, without delayed bank debits.
        allowed_payment_method_types: ['card'],
        expires_at: expiresAt,
        line_items: [{
          quantity: 1,
          price_data: {
            currency: offer.currency, unit_amount: offer.amount,
            product_data: {
              name: 'Nogoon · Private 1:1 setup',
              description: `${offer.durationMinutes}-minute video call · ${new Date(slot).toUTCString()}. The method is free.`,
            },
          },
        }],
        metadata, payment_intent_data: { metadata },
        success_url: 'https://nogoon.io/session#booking=' + token,
        cancel_url: 'https://nogoon.io/session#cancelled=' + token,
      }, { ...stripeOptions, idempotencyKey: 'setup-' + id });
      if (!session.url || !session.id) throw new Error('Missing Stripe URL');
      const pending = {
        id, slot, createdAt, durationMinutes: offer.durationMinutes, status: 'pending',
        sessionId: session.id, holdUntil: createdAt + 600000, meetingUrl: 'https://meet.jit.si/' + randomBytes(20).toString('hex'),
      };
      await redis.set(tokenKey(id), slot, { exat: keepUntil(slot) });
      if (!await change(hold, pending)) throw new Error('Reservation expired');
      return { url: session.url };
    } catch (error) {
      await Promise.allSettled([
        change(hold, null),
        session?.id && stripe.checkout.sessions.expire(session.id, {}, stripeOptions),
      ]);
      throw error;
    }
  }

  // Accept only signed webhook data or a server-to-server retrieval. The
  // success URL's opaque token alone cannot confirm a payment.
  async function settle(session, failed = false) {
    const id = session.metadata?.booking_id;
    if (session.metadata?.kind !== 'setup_session' || !/^[0-9a-f]{64}$/.test(id)) {
      throw new Error('Invalid booking metadata');
    }
    const slot = await redis.get(tokenKey(id));
    const record = slot && await redis.get(slotKey(slot));
    if (record?.id !== id || record.sessionId !== session.id) {
      if (session.payment_status === 'paid') throw new Error('Booking not found');
      return { status: 'expired' };
    }
    if (session.payment_status !== 'paid') {
      if (record.status === 'pending' && (session.status === 'expired' || failed)) {
        await change(record, null);
        return { status: 'expired' };
      }
      return record;
    }
    if (session.status !== 'complete' || session.mode !== 'payment' ||
        session.amount_total !== offer.amount || session.currency !== offer.currency) {
      throw new Error('Unexpected booking payment');
    }
    const confirmed = { ...record, status: 'confirmed' };
    if (record.status !== 'confirmed' && !await change(record, confirmed)) {
      const current = await redis.get(slotKey(slot));
      if (current?.id !== id || current.status !== 'confirmed') throw new Error('Booking ownership changed');
    }
    await notify(confirmed, session.customer_details?.email, { env, redis, send });
    return confirmed;
  }

  async function status(token, cancel = false) {
    if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) throw new BookingError(400, 'Invalid booking reference');
    const id = digest(token);
    const slot = await redis.get(tokenKey(id));
    let record = slot && await redis.get(slotKey(slot));
    if (record?.id !== id) return { status: 'expired' };
    if (record.status === 'pending') {
      const session = await retrieve(record, cancel);
      try {
        record = await settle(session);
      } catch (error) {
        // A temporary email outage must not hide a confirmed appointment.
        // Stripe retries the webhook independently for any missing receipts.
        record = await redis.get(slotKey(slot));
        if (record?.id !== id || record.status !== 'confirmed') throw error;
      }
    }
    if (record.status === 'expired') return { status: 'expired' };
    const result = { status: record.status, slot, durationMinutes: record.durationMinutes };
    if (record.status === 'confirmed') {
      result.meetingUrl = record.meetingUrl;
      result.receipt = 'session_' + digest('receipt:' + record.id).slice(0, 24);
    }
    return result;
  }

  return { availability, start, status, settle };
}

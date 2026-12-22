import { FREE_SESSION, FREE_URL } from '../lib/free.js';

// The desktop installer still calls this route before showing its key field.
// Even old test, recovery and hosted links must only open free activation.
// The optional 1:1 service has a separate booking endpoint.
export default function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  const params = new URL(req.url || '', FREE_URL).searchParams;
  const json = req.query?.json === '1' || params.get('json') === '1';
  const resume = req.query?.resume === '1' || params.get('resume') === '1';
  if (json || resume) {
    return res.status(200).json({ url: FREE_URL, sessionId: FREE_SESSION, free: true });
  }
  return res.redirect(303, FREE_URL);
}

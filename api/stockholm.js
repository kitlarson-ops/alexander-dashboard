const { createHash, timingSafeEqual } = require('node:crypto');

module.exports = (req, res) => {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({error:'method_not_allowed'});
  }
  if (Date.now() >= Date.parse('2026-12-12T00:00:00+01:00')) {
    return res.status(410).json({error:'expired'});
  }
  const expected = process.env.ALEX_STOCKHOLM_CODE_SHA256 || '';
  const payload = process.env.ALEX_STOCKHOLM_GUIDE || '';
  if (!/^[a-f0-9]{64}$/.test(expected) || !payload) {
    return res.status(503).json({error:'unavailable'});
  }
  const code = req.body?.code;
  if (typeof code !== 'string' || code.length > 80) return res.status(401).json({error:'invalid_code'});
  const digest = createHash('sha256').update(code.trim().toUpperCase(), 'utf8').digest();
  if (!timingSafeEqual(digest, Buffer.from(expected, 'hex'))) {
    return res.status(401).json({error:'invalid_code'});
  }
  try {
    const guide = JSON.parse(payload);
    const correction = process.env.ALEX_STOCKHOLM_GUIDE_LINE_UPDATE;
    if (correction) {
      const { old: oldLine, newer } = JSON.parse(correction);
      const lines = guide.days?.[0]?.[1];
      if (typeof oldLine !== 'string' || typeof newer !== 'string' || !Array.isArray(lines)) throw new Error('invalid correction');
      const i = lines.indexOf(oldLine);
      if (i < 0 || lines.lastIndexOf(oldLine) !== i) throw new Error('unmatched correction');
      lines[i] = newer;
      guide.revision = 2;
    }
    return res.status(200).json(guide);
  } catch {
    return res.status(503).json({error:'unavailable'});
  }
};
/* Ahí Vamos: servicio de sugerencias (calendario, guiones, tendencias, análisis).
   La página manda el pedido con la sesión de quien está dentro; aquí se revisa que la cuenta tenga acceso
   y se responde. La clave de Anthropic vive en Secret Manager (ANTHROPIC_API_KEY), nunca en la página. */
const { onRequest } = require('firebase-functions/v2/https');
const { defineSecret } = require('firebase-functions/params');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const { getAuth } = require('firebase-admin/auth');
const Anthropic = require('@anthropic-ai/sdk');

initializeApp();
const db = getFirestore();
const CLAVE = defineSecret('ANTHROPIC_API_KEY');

const DIAS_PRUEBA = 14;          // igual que config.js y firestore.rules
const LIMITE_DIARIO = 150;       // pedidos por cuenta y por día (cuida el gasto)
const MODELO = 'claude-opus-5-5';
const ORIGENES = ['https://nanditax1987.github.io', /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/];

const SISTEMA = 'Eres la estratega de contenido de la suite Ahí Vamos. Respondes en español, con tono cercano y práctico. ' +
  'Nunca menciones que eres una inteligencia artificial, un asistente, un modelo ni ninguna herramienta o marca de IA. ' +
  'Cuando el pedido diga que respondas solo con JSON, responde únicamente con ese JSON válido, sin texto antes ni después y sin bloques de código.';

async function conAcceso(uid) {
  const [adm, cta] = await Promise.all([db.doc('config/admin').get(), db.doc('cuentas/' + uid).get()]);
  if (adm.exists) {
    const a = adm.data() || {};
    if (a.uid === uid || (Array.isArray(a.uids) && a.uids.includes(uid))) return true;
  }
  if (!cta.exists) return false;
  const c = cta.data() || {};
  if (c.bloqueada === true) return false;
  const ahora = Date.now();
  const creada = c.creada && c.creada.toMillis ? c.creada.toMillis() : 0;
  const hasta = c.activaHasta && c.activaHasta.toMillis ? c.activaHasta.toMillis() : 0;
  return creada + DIAS_PRUEBA * 864e5 > ahora || hasta > ahora;
}

async function contar(uid) {
  const dia = new Date().toISOString().slice(0, 10);
  const ref = db.doc('uso/' + uid + '_' + dia);
  return db.runTransaction(async t => {
    const s = await t.get(ref);
    const n = (s.exists ? s.data().n : 0) + 1;
    if (n > LIMITE_DIARIO) return false;
    t.set(ref, { uid, dia, n }, { merge: true });
    return true;
  });
}

exports.sugerir = onRequest(
  { secrets: [CLAVE], cors: ORIGENES, timeoutSeconds: 300, memory: '512MiB', maxInstances: 5, region: 'us-central1' },
  async (req, res) => {
    if (req.method !== 'POST') return res.status(405).json({ error: 'metodo' });
    const m = (req.get('Authorization') || '').match(/^Bearer (.+)$/);
    if (!m) return res.status(401).json({ error: 'sin_sesion' });
    let u;
    try { u = await getAuth().verifyIdToken(m[1]); } catch (e) { return res.status(401).json({ error: 'sin_sesion' }); }
    if (!(await conAcceso(u.uid))) return res.status(403).json({ error: 'sin_acceso' });
    if (!(await contar(u.uid))) return res.status(429).json({ error: 'limite' });

    const b = req.body || {};
    const prompt = b.prompt;
    if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 80000) return res.status(400).json({ error: 'pedido' });
    const imgs = (Array.isArray(b.images) ? b.images : []).slice(0, 8)
      .filter(i => i && /^image\/(jpeg|png|webp|gif)$/.test(i.tipo) && typeof i.data === 'string' && i.data.length < 7e6);

    const client = new Anthropic({ apiKey: CLAVE.value() });
    try {
      const msg = await client.beta.messages.create({
        model: MODELO,
        max_tokens: 16000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: { effort: 'medium' },
        system: SISTEMA,
        messages: [{ role: 'user', content: [
          ...imgs.map(i => ({ type: 'image', source: { type: 'base64', media_type: i.tipo, data: i.data } })),
          { type: 'text', text: prompt }
        ] }]
      });
      if (msg.stop_reason === 'refusal') return res.status(422).json({ error: 'rechazo' });
      const text = msg.content.filter(x => x.type === 'text').map(x => x.text).join('');
      return res.json({ text });
    } catch (e) {
      console.error('sugerir', e && e.status, e && e.message);
      if (e instanceof Anthropic.RateLimitError) return res.status(503).json({ error: 'ocupado' });
      if (e instanceof Anthropic.APIError) return res.status(502).json({ error: 'servicio' });
      return res.status(500).json({ error: 'interno' });
    }
  }
);

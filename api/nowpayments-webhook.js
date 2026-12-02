import crypto from 'crypto';

const PLAN_CONFIG = {
  weekly:  { days: 7, usd: 1.20 },
  monthly: { days: 30, usd: 3.13 },
  yearly:  { days: 365, usd: 24.08 }
};

function sortObject(obj) {
  if (Array.isArray(obj)) return obj.map(sortObject);

  if (obj !== null && typeof obj === 'object') {
    return Object.keys(obj).sort().reduce((result, key) => {
      result[key] = sortObject(obj[key]);
      return result;
    }, {});
  }

  return obj;
}

function randomCode() {
  return crypto.randomBytes(16).toString('hex').toUpperCase();
}

function verifySignature(body, signature, secret) {
  if (
    typeof signature !== 'string' ||
    !/^[a-f0-9]{128}$/i.test(signature)
  ) return false;

  const expected = crypto
    .createHmac('sha512', secret)
    .update(JSON.stringify(sortObject(body)))
    .digest();

  return crypto.timingSafeEqual(
    Buffer.from(signature, 'hex'),
    expected
  );
}

async function getVerifiedPayment(paymentId) {
  const apiKey = process.env.NOWPAYMENTS_API_KEY;

  if (!apiKey) {
    throw new Error('NOWPayments API key is missing');
  }

  const response = await fetch(
    `https://api.nowpayments.io/v1/payment/${encodeURIComponent(paymentId)}`,
    {
      headers: {
        'x-api-key': apiKey
      }
    }
  );

  if (!response.ok) {
    throw new Error('Could not verify payment with NOWPayments');
  }

  return response.json();
}

async function insertPaymentCode({ code, plan, days, paymentRef }) {
  const baseUrl = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!baseUrl || !serviceKey) {
    throw new Error('Supabase configuration is missing');
  }

  const url = new URL('/rest/v1/codes', baseUrl);
  url.searchParams.set('on_conflict', 'payment_ref');

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=ignore-duplicates,return=representation'
    },
    body: JSON.stringify([{
      code,
      plan,
      days,
      payment_ref: paymentRef
    }])
  });

  if (!response.ok) {
    console.error('Supabase insert failed:', await response.text());
    throw new Error('Could not save payment code');
  }

  const rows = await response.json();
  return rows.length > 0;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const secret = process.env.NOWPAYMENTS_IPN_SECRET;

    if (!secret) {
      throw new Error('NOWPayments IPN secret is missing');
    }

    const body = req.body;

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return res.status(400).json({ error: 'Invalid webhook body' });
    }

    const signature = req.headers['x-nowpayments-sig'];

    if (!verifySignature(body, signature, secret)) {
      return res.status(401).json({ error: 'Invalid signature' });
    }

    const { payment_status, order_id, payment_id } = body;

    // Only fully completed payments receive access codes.
    if (payment_status !== 'finished') {
      return res.status(200).json({ received: true });
    }

    if (
      typeof order_id !== 'string' ||
      order_id.length > 200 ||
      !Number.isFinite(Number(payment_id))
    ) {
      return res.status(400).json({ error: 'Invalid payment reference' });
    }

    // Independently verify the payment with NOWPayments.
    const payment = await getVerifiedPayment(payment_id);

    if (
      String(payment.payment_id) !== String(payment_id) ||
      payment.order_id !== order_id
    ) {
      return res.status(400).json({ error: 'Payment reference mismatch' });
    }

    // Retry later if the API has not yet updated its payment status.
    if (payment.payment_status !== 'finished') {
      throw new Error('Payment is not yet marked finished by NOWPayments');
    }

    const plan = order_id.split('-')[0];
    const config = PLAN_CONFIG[plan];

    if (!config) {
      return res.status(400).json({ error: 'Invalid payment plan' });
    }

    const amount = Number(payment.price_amount);

    if (
      !Number.isFinite(amount) ||
      Math.round(amount * 100) !== Math.round(config.usd * 100) ||
      String(payment.price_currency).toLowerCase() !== 'usd' ||
      String(payment.pay_currency).toLowerCase() !== 'usdttrc20'
    ) {
      return res.status(400).json({ error: 'Payment details mismatch' });
    }

    const inserted = await insertPaymentCode({
      code: randomCode(),
      plan,
      days: config.days,
      paymentRef: order_id
    });

    if (!inserted) {
      console.log('Payment already processed');
    } else {
      console.log('Payment code created');
    }

    return res.status(200).json({ received: true });

  } catch (error) {
    console.error('NOWPayments webhook error:', error);

    return res.status(500).json({
      error: 'Webhook processing error'
    });
  }
}

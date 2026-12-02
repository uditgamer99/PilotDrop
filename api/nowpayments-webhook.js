import crypto from 'crypto';

const PLAN_CONFIG = {
  weekly:  { days: 7,   usd: 1.20 },
  monthly: { days: 30,  usd: 3.13 },
  yearly:  { days: 365, usd: 24.08 }
};

// Sort object keys recursively for NOWPayments signature verification.
function sortObject(obj) {
  if (Array.isArray(obj)) {
    return obj.map(sortObject);
  }

  if (obj !== null && typeof obj === 'object') {
    return Object.keys(obj).sort().reduce((result, key) => {
      result[key] = sortObject(obj[key]);
      return result;
    }, {});
  }

  return obj;
}

// Generate a stronger, unpredictable access code.
function randomCode() {
  return crypto.randomBytes(16).toString('hex').toUpperCase();
}

function verifySignature(body, signature, secret) {
  if (
    typeof signature !== 'string' ||
    !/^[a-f0-9]{128}$/i.test(signature)
  ) {
    return false;
  }

  const expected = crypto
    .createHmac('sha512', secret)
    .update(JSON.stringify(sortObject(body)))
    .digest();

  const received = Buffer.from(signature, 'hex');

  return crypto.timingSafeEqual(received, expected);
}

// Insert only if this payment reference has not already been processed.
// Requires a UNIQUE constraint/index on payment_ref in Supabase.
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
    const errorText = await response.text();
    console.error('Supabase insert failed:', errorText);
    throw new Error('Could not save payment code');
  }

  const rows = await response.json();

  // Empty result means this payment reference already existed.
  return rows.length > 0;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({
      error: 'Method Not Allowed'
    });
  }

  try {
    const secret = process.env.NOWPAYMENTS_IPN_SECRET;

    if (!secret) {
      console.error('NOWPayments IPN secret is missing');
      return res.status(500).json({
        error: 'Webhook configuration error'
      });
    }

    const body = req.body;

    if (
      !body ||
      typeof body !== 'object' ||
      Array.isArray(body)
    ) {
      return res.status(400).json({
        error: 'Invalid webhook body'
      });
    }

    const signature = req.headers['x-nowpayments-sig'];

    if (!verifySignature(body, signature, secret)) {
      console.warn('NOWPayments webhook: invalid signature');

      return res.status(401).json({
        error: 'Invalid signature'
      });
    }

    const {
      payment_status,
      order_id,
      price_amount,
      price_currency,
      pay_currency
    } = body;

    // Ignore payment updates that do not represent completed payments.
    if (
      payment_status !== 'finished' &&
      payment_status !== 'confirmed'
    ) {
      return res.status(200).json({
        received: true
      });
    }

    if (typeof order_id !== 'string' || order_id.length > 200) {
      return res.status(400).json({
        error: 'Invalid order reference'
      });
    }

    const plan = order_id.split('-')[0];
    const config = PLAN_CONFIG[plan];

    if (!config) {
      console.warn('NOWPayments webhook: unknown plan');
      return res.status(400).json({
        error: 'Invalid payment plan'
      });
    }

    // Validate the invoice amount and currencies.
    const receivedAmount = Number(price_amount);

    if (
      !Number.isFinite(receivedAmount) ||
      Math.round(receivedAmount * 100) !==
        Math.round(config.usd * 100) ||
      String(price_currency).toLowerCase() !== 'usd' ||
      String(pay_currency).toLowerCase() !== 'usdttrc20'
    ) {
      console.warn('NOWPayments webhook: payment details mismatch');

      return res.status(400).json({
        error: 'Payment details do not match'
      });
    }

    const inserted = await insertPaymentCode({
      code: randomCode(),
      plan,
      days: config.days,
      paymentRef: order_id
    });

    if (!inserted) {
      console.log('NOWPayments: payment already processed');
    } else {
      console.log('NOWPayments: payment code created');
    }

    return res.status(200).json({
      received: true
    });

  } catch (error) {
    console.error('NOWPayments webhook error:', error);

    return res.status(500).json({
      error: 'Webhook processing error'
    });
  }
}

import Stripe from "stripe";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
const orderStore = globalThis.__vexonOrders || (globalThis.__vexonOrders = new Map());

export const config = {
  api: { bodyParser: false }
};

async function readRawBody(req) {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks);
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const sig = req.headers["stripe-signature"];
  const rawBody = await readRawBody(req);

  let event;
  try {
    event = stripe.webhooks.constructEvent(
      rawBody,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET
    );
  } catch (err) {
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object;
    const meta = session.metadata || {};
    const orderId = meta.orderId || `STR-${session.id.slice(-6).toUpperCase()}`;

    const confirmedRecord = {
      orderId,
      paid: true,
      status: "Paid & Confirmed via Stripe Webhook",
      payRef: meta.payRef || "",
      stripeSessionId: session.id,
      amountPaidGBP: ((session.amount_total || 0) / 100).toFixed(2),
      customerName: meta.customerName || "",
      customerEmail: session.customer_details?.email || meta.customerEmail || "",
      customerPhone: meta.customerPhone || "",
      fulfilmentText: meta.fulfilmentText || "",
      itemsText: meta.itemsText || "",
      referral: meta.referral || "Direct",
      confirmedAt: new Date().toISOString()
    };

    orderStore.set(orderId, confirmedRecord);
    if (confirmedRecord.customerEmail) orderStore.set(confirmedRecord.customerEmail.toLowerCase(), confirmedRecord);
    if (confirmedRecord.customerPhone) orderStore.set(confirmedRecord.customerPhone.trim(), confirmedRecord);

    try {
      await fetch("https://formsubmit.co/ajax/charlestechsolutions18@gmail.com", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({
          _subject: `PAID CONFIRMED: Vexon Order ${orderId} (£${confirmedRecord.amountPaidGBP})`,
          _template: "table",
          Order_ID: orderId,
          Payment_Status: "PAID VIA STRIPE WEBHOOK",
          Amount_Paid_GBP: `£${confirmedRecord.amountPaidGBP}`,
          Stripe_Session: session.id,
          Customer_Name: confirmedRecord.customerName,
          Customer_Email: confirmedRecord.customerEmail,
          Customer_Phone: confirmedRecord.customerPhone,
          Fulfilment: confirmedRecord.fulfilmentText,
          Items: confirmedRecord.itemsText,
          Referral: confirmedRecord.referral
        })
      });
    } catch (e) {
      // Non-blocking fallback
    }
  }

  return res.status(200).json({ received: true });
}

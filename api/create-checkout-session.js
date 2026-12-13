import Stripe from "stripe";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const {
      orderId,
      payRef,
      amountGBP,
      customerName,
      customerEmail,
      customerPhone,
      fulfilmentText,
      itemsText,
      referral
    } = req.body || {};

    const pence = Math.round(Number(amountGBP || 0) * 100);
    if (!orderId || !pence || pence < 50) {
      return res.status(400).json({ error: "Invalid order total" });
    }

    const origin = req.headers.origin || "https://vexon-wines.vercel.app";

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      payment_method_types: ["card"],
      customer_email: customerEmail || undefined,
      line_items: [
        {
          price_data: {
            currency: "gbp",
            product_data: {
              name: `Vexon Wines Order ${orderId}`,
              description: `${itemsText || "Drinks order"} · ${fulfilmentText || ""}`.slice(0, 450)
            },
            unit_amount: pence
          },
          quantity: 1
        }
      ],
      metadata: {
        orderId,
        payRef: payRef || "",
        customerName: customerName || "",
        customerPhone: customerPhone || "",
        fulfilmentText: fulfilmentText || "",
        itemsText: itemsText || "",
        referral: referral || "Direct"
      },
      success_url: `${origin}/?paid_order=${encodeURIComponent(orderId)}`,
      cancel_url: `${origin}/?cancelled_order=${encodeURIComponent(orderId)}`
    });

    return res.status(200).json({ url: session.url, sessionId: session.id });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}

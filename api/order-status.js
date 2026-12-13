const orderStore = globalThis.__vexonOrders || (globalThis.__vexonOrders = new Map());

export default async function handler(req, res) {
  const q = String(req.query.q || "").trim().toLowerCase();
  if (!q) return res.status(200).json({ order: null });

  for (const [, val] of orderStore.entries()) {
    if (
      val.orderId.toLowerCase().includes(q) ||
      (val.customerEmail || "").toLowerCase().includes(q) ||
      (val.customerPhone || "").toLowerCase().includes(q) ||
      (val.customerName || "").toLowerCase().includes(q)
    ) {
      return res.status(200).json({ order: val });
    }
  }

  return res.status(200).json({ order: null });
}

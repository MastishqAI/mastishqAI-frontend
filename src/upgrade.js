import api from "./api";

let scriptPromise = null;
const loadCheckout = () => {
  if (window.Razorpay) return Promise.resolve();
  if (!scriptPromise) scriptPromise = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js"; s.async = true;
    s.onload = resolve; s.onerror = () => { scriptPromise = null; reject(new Error("Couldn't load the payment window. Check your connection.")); };
    document.body.appendChild(s);
  });
  return scriptPromise;
};

// Starts monthly auto-pay for Pro. Razorpay Checkout asks the learner to approve the recurring payment (UPI AutoPay or card).
// Resolves { plan, planExpiresAt, autopay } once the server has verified the first payment, or null if the learner closed the window.
// Throws an Error with a readable message otherwise.
export async function buyPro(user, price, coupon) {
  await loadCheckout();
  const s = await api.post("/payments/subscribe", coupon ? { coupon } : {});
  return new Promise((resolve, reject) => {
    const rz = new window.Razorpay({
      key: s.keyId, subscription_id: s.subscriptionId,
      name: "Mastishq.ai", description: `Pro, ₹${price ?? s.amount / 100} every month (auto-pay)`,
      prefill: { name: user?.name, email: user?.email, contact: user?.phone },
      theme: { color: "#4A9BE8" },
      handler: async (resp) => {
        try { resolve(await api.post("/payments/verify-subscription", resp)); }
        catch (e) { reject(new Error(e.message || "We received your payment but couldn't confirm it yet. It will show up shortly; contact support if it doesn't.")); }
      },
      modal: { ondismiss: () => resolve(null) },
    });
    rz.on("payment.failed", (r) => reject(new Error(r?.error?.description || "Payment failed. You have not been charged.")));
    rz.open();
  });
}

// Stops the monthly charge. Pro stays until the month already paid for ends.
export const cancelAutopay = () => api.post("/payments/cancel-subscription");

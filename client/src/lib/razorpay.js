// Loads Razorpay Checkout once and opens it as a promise.
let loading;

function loadScript() {
  if (window.Razorpay) return Promise.resolve();
  loading ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = resolve;
    s.onerror = () => {
      loading = undefined;
      reject(new Error('Could not load the payment window. Check your connection and try again.'));
    };
    document.body.appendChild(s);
  });
  return loading;
}

/**
 * Opens Razorpay Checkout.
 * Resolves with { orderId, paymentId, signature } on success.
 * Rejects with { dismissed: true } if the user closes it, or { failed: true, reason } if the payment fails.
 */
export async function openCheckout({ keyId, orderId, amount, currency, title, user }) {
  await loadScript();
  return new Promise((resolve, reject) => {
    const rzp = new window.Razorpay({
      key: keyId,
      order_id: orderId,
      amount,
      currency,
      name: 'LearnLoop',
      description: title,
      prefill: { name: user?.name, email: user?.email },
      theme: { color: '#6d5dfc' },
      handler: (res) =>
        resolve({ orderId: res.razorpay_order_id, paymentId: res.razorpay_payment_id, signature: res.razorpay_signature }),
      modal: { ondismiss: () => reject({ dismissed: true }) },
    });
    rzp.on('payment.failed', (res) => reject({ failed: true, reason: res?.error?.description ?? 'Payment failed' }));
    rzp.open();
  });
}

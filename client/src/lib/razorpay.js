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
 * - Resolves with { orderId, paymentId, signature } when a payment succeeds.
 * - A failed card attempt does NOT end checkout: Razorpay keeps the window open so the user can
 *   retry, so we only report it through onFailedAttempt(reason).
 * - Rejects with { dismissed: true, lastFailure } when the user closes the window without paying.
 */
export async function openCheckout({ keyId, orderId, amount, currency, title, user, onFailedAttempt = () => {} }) {
  await loadScript();
  return new Promise((resolve, reject) => {
    let lastFailure = null;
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
      modal: { ondismiss: () => reject({ dismissed: true, lastFailure }) },
    });
    rzp.on('payment.failed', (res) => {
      lastFailure = res?.error?.description ?? 'Payment failed';
      onFailedAttempt(lastFailure);
    });
    rzp.open();
  });
}

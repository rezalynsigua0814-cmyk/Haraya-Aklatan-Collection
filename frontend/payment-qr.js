// frontend/payment-qr.js
// Step 2 of Checkout: Cross-Device QR Code Payment
// Device A displays the QR code -> Device B scans it to open pay.html (Amount + Confirm/Cancel)
// Device A polls /api/payment-sessions/:ref and automatically releases the Final E-Receipt on confirmation.
(function () {
  const API_BASE =
    window.HARAYA_API_BASE ||
    (window.location.port === '3000'
      ? window.location.origin
      : `http://${window.location.hostname}:3000`);

  let pendingPaymentPayload = null;
  let selectedPaymentChannel = 'QRPh';
  let pollTimerId = null;

  function injectQRPaymentStyles() {
    if (document.getElementById('haraya-qr-payment-styles')) return;
    const style = document.createElement('style');
    style.id = 'haraya-qr-payment-styles';
    style.textContent = `
      .qr-pay-channel-row {
        display: flex;
        gap: 8px;
        margin-bottom: 14px;
        flex-wrap: wrap;
      }
      .qr-pay-channel-btn {
        flex: 1;
        min-width: 90px;
        background: rgba(22, 18, 15, 0.95);
        border: 1px solid var(--border-brown);
        color: var(--text-muted);
        padding: 8px 10px;
        border-radius: 7px;
        font-family: 'Montserrat', sans-serif;
        font-size: 0.78rem;
        font-weight: 700;
        cursor: pointer;
        transition: all 0.2s ease;
      }
      .qr-pay-channel-btn:hover {
        border-color: var(--accent-primary);
        color: var(--text-cream);
      }
      .qr-pay-channel-btn.active {
        background: var(--btn-brown);
        border-color: var(--accent-primary);
        color: var(--accent-primary);
        box-shadow: 0 0 10px var(--accent-glow);
      }
      .qr-pay-stage {
        background: rgba(20, 17, 14, 0.96);
        border: 1px solid var(--border-brown);
        border-radius: 12px;
        padding: 20px 16px;
        text-align: center;
        margin-bottom: 14px;
      }
      .qr-pay-frame {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        background: #ffffff;
        padding: 12px;
        border-radius: 10px;
        border: 3px solid var(--accent-primary);
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.75);
        margin: 8px 0 12px;
      }
      .qr-pay-frame img {
        width: 200px;
        height: 200px;
        display: block;
      }
      .qr-pay-ref-pill {
        display: inline-block;
        font-family: monospace;
        font-size: 0.78rem;
        color: var(--text-cream);
        background: rgba(38, 29, 23, 0.95);
        border: 1px solid var(--border-brown);
        padding: 4px 10px;
        border-radius: 5px;
      }
      .qr-waiting-pill {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        margin-top: 12px;
        padding: 6px 14px;
        border-radius: 999px;
        font-size: 0.76rem;
        font-weight: 600;
        background: rgba(217, 130, 43, 0.14);
        border: 1px solid rgba(217, 130, 43, 0.65);
        color: #f3b169;
      }
      .qr-waiting-dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: #f3b169;
        animation: qrPulse 1.2s infinite ease-in-out;
      }
      @keyframes qrPulse {
        0%, 100% { opacity: 0.3; transform: scale(0.85); }
        50% { opacity: 1; transform: scale(1.15); }
      }
      .qr-pay-note {
        font-size: 0.78rem;
        color: var(--text-muted);
        line-height: 1.5;
        margin-top: 10px;
      }
      .qr-localhost-hint {
        margin-top: 10px;
        padding: 8px 10px;
        border-radius: 6px;
        background: rgba(38, 29, 23, 0.75);
        border: 1px dashed rgba(140, 98, 57, 0.65);
        font-size: 0.72rem;
        color: var(--text-muted);
        line-height: 1.45;
      }
      .qr-action-pair {
        display: flex;
        gap: 10px;
        width: 100%;
      }
      .qr-action-pair .form-btn {
        flex: 1;
        margin-top: 0;
      }
    `;
    document.head.appendChild(style);
  }

  injectQRPaymentStyles();

  function stopPaymentPolling() {
    if (pollTimerId) {
      clearInterval(pollTimerId);
      pollTimerId = null;
    }
  }

  function generatePaymentRef() {
    const stamp = Date.now().toString().slice(-6);
    const rand = Math.floor(100 + Math.random() * 900);
    return `PAY-${stamp}-${rand}`;
  }

  function buildPayPageUrl(ref, totalAmount, itemCount, channel) {
    const baseUrl = new URL('pay.html', window.location.href);
    baseUrl.searchParams.set('ref', ref);
    baseUrl.searchParams.set('amount', Number(totalAmount || 0).toFixed(2));
    baseUrl.searchParams.set('channel', channel);
    baseUrl.searchParams.set('items', String(itemCount || 1));
    return baseUrl.toString();
  }

  async function registerPaymentSessionOnServer() {
    if (!pendingPaymentPayload) return;
    const { paymentRef, totalAmount, itemCount } = pendingPaymentPayload;
    try {
      await fetch(`${API_BASE}/api/payment-sessions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ref: paymentRef,
          amount: totalAmount,
          channel: selectedPaymentChannel,
          itemCount: itemCount
        })
      });
    } catch (e) {}
  }

  function startPaymentPolling() {
    stopPaymentPolling();
    if (!pendingPaymentPayload) return;
    const ref = pendingPaymentPayload.paymentRef;

    pollTimerId = setInterval(async () => {
      if (!pendingPaymentPayload || pendingPaymentPayload.paymentRef !== ref) {
        stopPaymentPolling();
        return;
      }
      try {
        const res = await fetch(`${API_BASE}/api/payment-sessions/${encodeURIComponent(ref)}`);
        if (!res.ok) return;
        const data = await res.json();
        if (data.status === 'CONFIRMED') {
          stopPaymentPolling();
          const callback = pendingPaymentPayload.onPaymentConfirmed;
          const paymentMeta = {
            paymentMethod: `${data.channel || selectedPaymentChannel} QR`,
            paymentRef: ref,
            paidAmount: pendingPaymentPayload.totalAmount,
            paidAt: data.paidAt || new Date().toISOString()
          };
          pendingPaymentPayload = null;
          if (callback) callback(paymentMeta);
        } else if (data.status === 'CANCELLED') {
          stopPaymentPolling();
          const onBack = pendingPaymentPayload.onBack;
          pendingPaymentPayload = null;
          if (onBack) onBack();
        }
      } catch (e) {}
    }, 2000);
  }

  function renderQRPaymentView() {
    const leftPanel = document.querySelector('#book-split-modal .book-split-left');
    if (!leftPanel || !pendingPaymentPayload) return;

    const { totalAmount, itemCount, paymentRef } = pendingPaymentPayload;
    const payUrl = buildPayPageUrl(paymentRef, totalAmount, itemCount, selectedPaymentChannel);
    const qrImgUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(payUrl)}`;
    const isLocalhost =
      window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';

    leftPanel.innerHTML = `
      <div class="book-detail-scroll">
        <div class="receipt-top-bar">
          <button type="button" class="receipt-back-btn" onclick="cancelQRPayment()">
            ← Back to Order Summary
          </button>
          <span class="receipt-step-tag">Step 2 of 3 • Scan QR Code</span>
        </div>

        <h2 class="receipt-heading">Scan QR Code to Pay</h2>
        <p class="receipt-subtext">
          Use another device to scan the QR code below. The payment amount and Confirm/Cancel options will appear on the scanning device.
        </p>

        <div class="qr-pay-channel-row">
          ${['QRPh', 'GCash', 'Maya']
            .map(
              (ch) => `
            <button type="button"
              class="qr-pay-channel-btn ${selectedPaymentChannel === ch ? 'active' : ''}"
              onclick="selectQRPaymentChannel('${ch}')">
              ${ch}
            </button>
          `
            )
            .join('')}
        </div>

        <div class="qr-pay-stage">
          <div class="qr-pay-frame">
            <img src="${qrImgUrl}" alt="Haraya Aklatan Payment QR Code">
          </div>
          <div>
            <span class="qr-pay-ref-pill">Ref: ${paymentRef} • ${selectedPaymentChannel}</span>
          </div>
          <div>
            <span class="qr-waiting-pill">
              <span class="qr-waiting-dot"></span>
              Waiting for payment confirmation from scanning device...
            </span>
          </div>
          <p class="qr-pay-note">
            Merchant: <strong>Haraya Aklatan Collection</strong><br>
            Once confirmed on the other device, your official e-receipt will appear here automatically.
          </p>
          ${
            isLocalhost
              ? `<div class="qr-localhost-hint">
                  <strong>Tip for Phone Scanning:</strong> You are currently on <code>localhost</code>. To scan from a phone on the same Wi-Fi, open this website using your PC's local IP (e.g., <code>http://192.168.x.x:5500</code>).
                </div>`
              : ''
          }
        </div>

        <div class="checkout-Sticky-footer">
          <div class="qr-action-pair">
            <button type="button" class="form-btn secondary" onclick="cancelQRPayment()">
              Cancel Payment
            </button>
          </div>
        </div>
      </div>
    `;
  }

  window.openQRPaymentView = function ({ totalAmount, itemCount = 1, onBack, onPaymentConfirmed }) {
    stopPaymentPolling();
    pendingPaymentPayload = {
      totalAmount: Number(totalAmount) || 0,
      itemCount: Number(itemCount) || 1,
      paymentRef: generatePaymentRef(),
      onBack: typeof onBack === 'function' ? onBack : null,
      onPaymentConfirmed: typeof onPaymentConfirmed === 'function' ? onPaymentConfirmed : null
    };
    selectedPaymentChannel = 'QRPh';
    renderQRPaymentView();
    registerPaymentSessionOnServer();
    startPaymentPolling();
  };

  window.selectQRPaymentChannel = function (channel) {
    selectedPaymentChannel = channel || 'QRPh';
    renderQRPaymentView();
    registerPaymentSessionOnServer();
  };

  window.cancelQRPayment = function () {
    stopPaymentPolling();
    const onBack = pendingPaymentPayload && pendingPaymentPayload.onBack;
    pendingPaymentPayload = null;
    if (onBack) {
      onBack();
    } else if (typeof renderBookModalContent === 'function') {
      renderBookModalContent();
    }
  };
})();
```[cite: 404, 405, 406, 407, 408, 409, 410, 411]

---

Reply **"next"** for File 3 of 4 (**`frontend/pay.html`**).

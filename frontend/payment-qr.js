// frontend/payment-qr.js
// Step 2 of Checkout: Cross-Device QR Code Payment
// Device A displays the QR code -> Device B scans it to open pay.html (Amount of Payment, Payment, Cancel)
// Device A polls /api/payment-sessions/:ref (with cache-busting) + localStorage fallback and releases the Final E-Receipt on confirmation.
(function () {
  const API_BASE =
    window.HARAYA_API_BASE ||
    (window.location.port === '3000'
      ? window.location.origin
      : `http://${window.location.hostname}:3000`);

  let pendingPaymentPayload = null;
  let selectedPaymentChannel = 'QRPh';
  let pollTimerId = null;
  let detectedLanIp = null;
  let serverReachable = true;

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
      .qr-pay-amount-banner {
        font-size: 1.55rem;
        font-weight: 700;
        color: var(--accent-primary);
        margin-bottom: 8px;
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

  async function fetchLanIpIfNeeded() {
    if (detectedLanIp) return detectedLanIp;
    try {
      const res = await fetch(`${API_BASE}/api/network-info?_=${Date.now()}`, {
        cache: 'no-store'
      });
      if (res.ok) {
        const info = await res.json();
        serverReachable = true;
        if (info && info.lanIp && info.lanIp !== 'localhost') {
          detectedLanIp = info.lanIp;
          return detectedLanIp;
        }
      }
    } catch (e) {
      serverReachable = false;
    }
    return null;
  }

  function buildPayPageUrl(ref, totalAmount, itemCount, channel) {
    const baseUrl = new URL('pay.html', window.location.href);
    const isLocalHost =
      baseUrl.hostname === 'localhost' || baseUrl.hostname === '127.0.0.1';

    if (isLocalHost && detectedLanIp) {
      baseUrl.protocol = 'http:';
      baseUrl.hostname = detectedLanIp;
      baseUrl.port = '3000';
      baseUrl.pathname = '/frontend/pay.html';
    }

    baseUrl.searchParams.set('ref', ref);
    baseUrl.searchParams.set('amount', Number(totalAmount || 0).toFixed(2));
    baseUrl.searchParams.set('channel', channel);
    baseUrl.searchParams.set('items', String(itemCount || 1));
    return baseUrl.toString();
  }

  function finalizeConfirmedPayment(channel, paidAt) {
    if (!pendingPaymentPayload) return;
    stopPaymentPolling();
    const payload = pendingPaymentPayload;
    pendingPaymentPayload = null;

    try {
      localStorage.removeItem(`haraya_qr_payment_status_${payload.paymentRef}`);
    } catch (e) {}

    if (typeof payload.onPaymentConfirmed === 'function') {
      payload.onPaymentConfirmed({
        paymentMethod: `${channel || selectedPaymentChannel} QR`,
        paymentRef: payload.paymentRef,
        paidAmount: payload.totalAmount,
        paidAt: paidAt || new Date().toISOString()
      });
    }
  }

  function finalizeCancelledPayment() {
    if (!pendingPaymentPayload) return;
    stopPaymentPolling();
    const payload = pendingPaymentPayload;
    pendingPaymentPayload = null;

    try {
      localStorage.removeItem(`haraya_qr_payment_status_${payload.paymentRef}`);
    } catch (e) {}

    if (typeof payload.onBack === 'function') {
      payload.onBack();
    }
  }

  async function registerPaymentSessionOnServer() {
    if (!pendingPaymentPayload) return;
    const { paymentRef, totalAmount, itemCount } = pendingPaymentPayload;
    try {
      const res = await fetch(`${API_BASE}/api/payment-sessions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ref: paymentRef,
          amount: totalAmount,
          channel: selectedPaymentChannel,
          itemCount: itemCount
        })
      });
      serverReachable = res.ok;
    } catch (e) {
      serverReachable = false;
    }
  }

  function checkLocalPaymentFallback(ref) {
    try {
      const raw = localStorage.getItem(`haraya_qr_payment_status_${ref}`);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.status === 'CONFIRMED') {
        finalizeConfirmedPayment(parsed.channel, parsed.paidAt);
        return true;
      }
      if (parsed && parsed.status === 'CANCELLED') {
        finalizeCancelledPayment();
        return true;
      }
    } catch (e) {}
    return false;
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

      if (checkLocalPaymentFallback(ref)) return;

      try {
        const res = await fetch(
          `${API_BASE}/api/payment-sessions/${encodeURIComponent(ref)}?_=${Date.now()}`,
          { cache: 'no-store' }
        );
        if (!res.ok) return;
        const data = await res.json();

        if (data.status === 'CONFIRMED') {
          finalizeConfirmedPayment(data.channel, data.paidAt);
        } else if (data.status === 'CANCELLED') {
          finalizeCancelledPayment();
        }
      } catch (e) {}
    }, 1200);
  }

  // Instant cross-tab listener when tested on the same device
  window.addEventListener('storage', (e) => {
    if (!pendingPaymentPayload || !e.key) return;
    if (e.key === `haraya_qr_payment_status_${pendingPaymentPayload.paymentRef}`) {
      checkLocalPaymentFallback(pendingPaymentPayload.paymentRef);
    }
  });

  function renderQRPaymentView() {
    const leftPanel = document.querySelector('#book-split-modal .book-split-left');
    if (!leftPanel || !pendingPaymentPayload) return;

    const { totalAmount, itemCount, paymentRef } = pendingPaymentPayload;
    const payUrl = buildPayPageUrl(paymentRef, totalAmount, itemCount, selectedPaymentChannel);
    const qrImgUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(payUrl)}`;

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
          Scan this QR code with another device to view the Amount of Payment and choose <strong>Payment</strong> or <strong>Cancel</strong>.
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
          <div class="qr-pay-amount-banner">₱${Number(totalAmount || 0).toFixed(2)}</div>
          <div class="qr-pay-frame">
            <img src="${qrImgUrl}" alt="Haraya Aklatan Payment QR Code">
          </div>
          <div>
            <span class="qr-pay-ref-pill">Ref: ${paymentRef} • ${selectedPaymentChannel}</span>
          </div>
          <div>
            <span class="qr-waiting-pill">
              <span class="qr-waiting-dot"></span>
              Waiting for payment confirmation...
            </span>
          </div>
          <p class="qr-pay-note">
            Merchant: <strong>Haraya Aklatan Collection</strong><br>
            Once confirmed on the scanning device, your final e-receipt will appear here automatically.
          </p>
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

  window.openQRPaymentView = async function ({ totalAmount, itemCount = 1, onBack, onPaymentConfirmed }) {
    stopPaymentPolling();
    pendingPaymentPayload = {
      totalAmount: Number(totalAmount) || 0,
      itemCount: Number(itemCount) || 1,
      paymentRef: generatePaymentRef(),
      onBack: typeof onBack === 'function' ? onBack : null,
      onPaymentConfirmed: typeof onPaymentConfirmed === 'function' ? onPaymentConfirmed : null
    };
    selectedPaymentChannel = 'QRPh';

    await fetchLanIpIfNeeded();
    renderQRPaymentView();
    await registerPaymentSessionOnServer();
    startPaymentPolling();
  };

  window.selectQRPaymentChannel = async function (channel) {
    selectedPaymentChannel = channel || 'QRPh';
    renderQRPaymentView();
    await registerPaymentSessionOnServer();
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

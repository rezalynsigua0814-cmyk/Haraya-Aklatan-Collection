// frontend/renewal.js
// One-Click "Renew Rental" quick-action from expiring notifications and Expired Rentals cards

(function () {
  function matchesRenewBook(book, key) {
    if (!book || !key) return false;
    if (typeof window.booksMatchId === 'function') {
      return window.booksMatchId(book, key);
    }
    const target = String(key).trim().toUpperCase();
    return (
      String(book.bookId || '').trim().toUpperCase() === target ||
      String(book.id || '').trim().toUpperCase() === target
    );
  }

  function injectRenewalStyles() {
    if (document.getElementById('haraya-renewal-styles')) return;
    const style = document.createElement('style');
    style.id = 'haraya-renewal-styles';
    style.textContent = `
      .renew-quick-btn {
        background: var(--btn-brown);
        border: 1px solid var(--accent-primary);
        color: var(--accent-primary);
        padding: 5px 12px;
        border-radius: 5px;
        font-family: 'Montserrat', sans-serif;
        font-size: 0.75rem;
        font-weight: 700;
        cursor: pointer;
        transition: all 0.2s ease;
        white-space: nowrap;
      }
      .renew-quick-btn:hover {
        background: var(--btn-brown-hover);
        box-shadow: 0 0 10px var(--accent-glow);
      }
      .notif-renew-row {
        margin-top: 8px;
        display: flex;
        justify-content: flex-end;
      }
    `;
    document.head.appendChild(style);
  }
  injectRenewalStyles();

  window.quickRenewRental = function (bookKey, event) {
    if (event) event.stopPropagation();
    const catalog = typeof getCatalog === 'function' ? getCatalog() : [];
    const book = catalog.find((b) => matchesRenewBook(b, bookKey));

    if (!book || book.available === false) {
      alert('This book is currently unavailable for renewal.');
      return;
    }
    if (typeof isAllowedForAge === 'function' && !isAllowedForAge(book)) {
      alert('This title is restricted for your current account age setting.');
      return;
    }

    const notifDrop = document.getElementById('notif-dropdown');
    if (notifDrop) notifDrop.classList.remove('open');

    if (typeof window.openBookDisplay === 'function') {
      window.openBookDisplay(String(book.bookId || book.id));
    }

    const tiers =
      typeof window.getBookPricingTiers === 'function'
        ? window.getBookPricingTiers(book)
        : [{ duration: '7 Days', days: 7, price: 85 }];
    const defaultTier = tiers[0];

    if (typeof window.openOrderSummaryView === 'function') {
      requestAnimationFrame(() => {
        window.openOrderSummaryView(book, defaultTier, 0);
      });
    }
  };
})();
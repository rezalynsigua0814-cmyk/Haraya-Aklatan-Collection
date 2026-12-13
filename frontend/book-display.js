// frontend/book-display.js
// Interactive 3D Hardcover Showcase + Editorial Book Display + Comments/Ratings + Section Navigation
var activeModalBook = null;
var selectedTierIndex = 0;

(function () {
  let activeSectionBookKeys = null;
  let pendingSectionBookKeys = null;
  let pendingSectionTimestamp = 0;
  let bookModalLeftObserver = null;
  let selectedReviewRating = 0;
  let editingReviewId = null;
  let stageViewMode = '3d'; // '3d' | 'flat' | 'zoom'
  let activeChapterReaderIndex = null;

  const BOOK_REVIEWS_STORAGE_KEY = 'haraya_book_reviews_v1';
  const SUBMISSIONS_STORAGE_KEY = 'haraya_book_submissions_v1';
  const FALLBACK_COVER = 'https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&q=80&w=600';
  const REVIEW_AVATAR_DIRS = [
    '../shared/avatars/',
    '../shared/avatars.jpg/',
    '../shared/avatars.png/'
  ];

  const RATING_LABELS = {
    1: '1/5 — Poor',
    2: '2/5 — Fair',
    3: '3/5 — Good',
    4: '4/5 — Great',
    5: '5/5 — Excellent'
  };

  function injectBookDisplayStyles() {
    if (document.getElementById('book-display-nav-styles')) return;
    const style = document.createElement('style');
    style.id = 'book-display-nav-styles';
    style.textContent = `
      @media (min-width: 861px) {
        .book-split-dialog {
          width: calc(100vw - 144px);
          max-width: 1360px;
          height: 88vh;
          min-height: 620px;
          max-height: 880px;
          border: 1.5px solid rgba(186, 134, 78, 0.8);
          box-shadow: 0 32px 90px rgba(0, 0, 0, 0.96), 0 0 0 1px rgba(245, 242, 235, 0.06);
        }

        .book-split-dialog .book-split-left,
        .book-split-dialog .book-split-right {
          height: 100%;
          min-height: 0;
        }
      }

      .book-split-dialog .book-split-close {
        top: 16px;
        right: 16px;
        width: 36px;
        height: 36px;
        background: rgba(14, 11, 9, 0.82);
        backdrop-filter: blur(8px);
        border: 1px solid rgba(186, 134, 78, 0.65);
        font-size: 1.35rem;
      }

      .book-split-dialog .book-split-close:hover {
        transform: rotate(90deg);
      }

      .book-nav-arrow {
        position: fixed;
        top: 50%;
        transform: translateY(-50%);
        z-index: 15;
        width: 48px;
        height: 48px;
        border-radius: 50%;
        background: rgba(18, 14, 11, 0.94);
        border: 1.5px solid var(--border-brown);
        color: var(--text-cream);
        font-size: 1.45rem;
        line-height: 1;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        box-shadow: 0 10px 28px rgba(0, 0, 0, 0.88);
        transition: all 0.22s ease;
        user-select: none;
      }

      .book-nav-arrow:hover {
        background: var(--btn-brown);
        border-color: var(--accent-primary);
        color: var(--accent-primary);
        box-shadow: 0 0 16px var(--accent-glow), 0 10px 28px rgba(0, 0, 0, 0.92);
        transform: translateY(-50%) scale(1.08);
      }

      .book-nav-arrow.prev { left: 16px; }
      .book-nav-arrow.next { right: 16px; }
      .book-nav-arrow.hidden { display: none !important; }

      @media (max-width: 860px) {
        .book-nav-arrow {
          width: 40px;
          height: 40px;
          font-size: 1.2rem;
          background: rgba(14, 11, 9, 0.92);
        }
        .book-nav-arrow.prev { left: 8px; }
        .book-nav-arrow.next { right: 8px; }
      }

      /* ================= LEFT PANEL: EDITORIAL SHOWCASE ================= */
      .book-split-dialog .book-split-left {
        padding: 24px 30px 20px;
        background:
          radial-gradient(circle at top left, rgba(92, 64, 51, 0.22) 0%, transparent 48%),
          linear-gradient(165deg, #16110e 0%, #0c0907 100%);
        border-right: 1px solid rgba(168, 118, 69, 0.42);
      }

      .book-detail-top-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        flex-wrap: wrap;
        gap: 10px;
        margin-bottom: 10px;
      }

      .book-eyebrow-badge {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        padding: 5px 13px;
        border-radius: 999px;
        font-size: 0.72rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.85px;
        color: #f0d7b1;
        background: rgba(92, 64, 51, 0.42);
        border: 1px solid rgba(186, 134, 78, 0.65);
      }

      .book-eyebrow-dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: #e2a458;
        box-shadow: 0 0 8px rgba(226, 164, 88, 0.9);
      }

      .book-detail-rating-group {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }

      .book-general-rating-display {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 5px 11px;
        background: rgba(24, 19, 15, 0.95);
        border: 1px solid rgba(140, 98, 57, 0.45);
        border-radius: 999px;
        white-space: nowrap;
      }

      .general-rating-stars {
        color: #e6a95c;
        font-size: 0.88rem;
        letter-spacing: 1px;
        line-height: 1;
      }

      .general-rating-value {
        font-size: 0.8rem;
        font-weight: 700;
        color: var(--text-cream);
      }

      .general-rating-max {
        font-size: 0.7rem;
        font-weight: 500;
        color: var(--text-muted);
      }

      .book-reviews-icon-btn {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 5px 12px;
        background: rgba(36, 27, 20, 0.95);
        border: 1px solid var(--border-brown);
        border-radius: 999px;
        color: var(--text-cream);
        font-family: 'Montserrat', sans-serif;
        font-size: 0.76rem;
        font-weight: 600;
        cursor: pointer;
        transition: all 0.2s ease;
        white-space: nowrap;
      }

      .book-reviews-icon-btn:hover {
        background: var(--btn-brown);
        border-color: var(--accent-primary);
        color: var(--accent-primary);
        box-shadow: 0 0 12px var(--accent-glow);
      }

      .book-reviews-icon-btn svg { color: #e6a95c; flex-shrink: 0; }
      .book-reviews-icon-score { color: #e6a95c; font-weight: 700; }
      .book-reviews-icon-count { color: var(--text-muted); font-size: 0.72rem; }

      .book-split-dialog .book-detail-title {
        font-family: Georgia, 'Times New Roman', serif;
        font-size: 1.72rem;
        font-weight: 700;
        color: #fcf8f0;
        line-height: 1.22;
        letter-spacing: -0.2px;
        margin-bottom: 5px;
      }

      .book-author-row {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
        margin-bottom: 12px;
        font-size: 0.9rem;
        color: var(--text-muted);
      }

      .book-author-link {
        color: #edd2a8;
        font-weight: 700;
        cursor: pointer;
        border-bottom: 1px dashed rgba(237, 210, 168, 0.6);
        padding-bottom: 1px;
        transition: all 0.2s ease;
      }

      .book-author-link:hover {
        color: #ffffff;
        border-bottom-color: #ffffff;
      }

      /* KEPT METADATA TABLE WITH EDITORIAL STYLING */
      .book-split-dialog .book-detail-grid {
        background: rgba(24, 19, 15, 0.92);
        border: 1px solid rgba(168, 118, 69, 0.5);
        border-radius: 10px;
        padding: 12px 16px;
        margin-bottom: 12px;
        display: flex;
        flex-direction: column;
        gap: 8px;
        box-shadow: inset 0 1px 0 rgba(255, 240, 220, 0.04);
      }

      .book-split-dialog .book-detail-row {
        display: flex;
        justify-content: space-between;
        align-items: center;
        font-size: 0.85rem;
        border-bottom: 1px solid rgba(140, 98, 57, 0.25);
        padding-bottom: 7px;
      }

      .book-split-dialog .book-detail-row:last-child {
        border-bottom: none;
        padding-bottom: 0;
      }

      /* EDITORIAL SYNOPSIS CALLOUT */
      .book-synopsis-card {
        position: relative;
        background: linear-gradient(90deg, rgba(48, 35, 25, 0.52) 0%, rgba(20, 16, 13, 0.68) 100%);
        border-left: 3px solid #d49450;
        border-radius: 0 10px 10px 0;
        padding: 11px 15px;
        margin-bottom: 14px;
      }

      .book-synopsis-eyebrow {
        font-size: 0.68rem;
        text-transform: uppercase;
        letter-spacing: 1px;
        color: #e0a356;
        font-weight: 700;
        margin-bottom: 4px;
      }

      .book-synopsis-text {
        font-size: 0.84rem;
        color: #e2dbd0;
        line-height: 1.58;
        margin: 0;
      }

      /* RENTAL TIER CARDS */
      .book-rental-section { margin-bottom: 10px; }

      .book-rental-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 8px;
      }

      .book-rental-title {
        font-size: 0.72rem;
        text-transform: uppercase;
        letter-spacing: 0.9px;
        color: var(--text-muted);
        font-weight: 700;
      }

      .book-rental-hint {
        font-size: 0.72rem;
        color: #d8ac79;
        font-weight: 600;
      }

      .book-split-dialog .rental-tier-grid {
        display: grid;
        grid-template-columns: repeat(5, minmax(0, 1fr));
        gap: 8px;
      }

      @media (max-width: 1120px) {
        .book-split-dialog .rental-tier-grid {
          grid-template-columns: repeat(3, minmax(0, 1fr));
        }
      }

      .book-split-dialog .rental-tier-btn {
        position: relative;
        background: rgba(24, 19, 15, 0.92);
        border: 1px solid rgba(140, 98, 57, 0.45);
        border-radius: 10px;
        padding: 9px 6px 8px;
        cursor: pointer;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 2px;
        transition: all 0.2s ease;
        font-family: 'Montserrat', sans-serif;
      }

      .book-split-dialog .rental-tier-btn:hover {
        transform: translateY(-2px);
        border-color: #d99b52;
        background: rgba(42, 31, 23, 0.95);
      }

      .book-split-dialog .rental-tier-btn.active {
        background: linear-gradient(180deg, rgba(96, 67, 53, 0.96) 0%, rgba(56, 38, 29, 0.98) 100%);
        border: 1.5px solid #ecc086;
        box-shadow: 0 6px 18px rgba(0, 0, 0, 0.65), 0 0 14px rgba(217, 155, 82, 0.3);
        transform: translateY(-2px);
      }

      .tier-check-dot {
        position: absolute;
        top: 5px;
        right: 6px;
        font-size: 0.65rem;
        color: #f3c68f;
        font-weight: 700;
        opacity: 0;
        transition: opacity 0.15s ease;
      }

      .rental-tier-btn.active .tier-check-dot { opacity: 1; }
      .book-split-dialog .tier-days { font-size: 0.74rem; color: var(--text-muted); font-weight: 600; }
      .book-split-dialog .rental-tier-btn.active .tier-days { color: #f7e6cf; }
      .book-split-dialog .tier-price { font-size: 0.96rem; font-weight: 700; color: var(--accent-primary); }
      .tier-daily-rate { font-size: 0.64rem; color: rgba(191, 161, 129, 0.72); font-weight: 500; }
      .rental-tier-btn.active .tier-daily-rate { color: #e2be94; }

      /* PINNED BOTTOM ACTION BAR */
      .book-pinned-footer {
        margin-top: auto;
        padding-top: 10px;
        border-top: 1px solid rgba(140, 98, 57, 0.3);
      }

      .book-split-dialog .book-action-feedback {
        min-height: 16px;
        font-size: 0.8rem;
        font-weight: 600;
        margin-bottom: 8px;
      }

      .book-split-dialog .book-action-row {
        display: flex;
        gap: 10px;
        flex-wrap: wrap;
        margin-top: 0;
      }

      .book-split-dialog .rent-confirm-btn {
        flex: 1.45;
        min-width: 195px;
        margin-top: 0;
        padding: 11px 18px;
        border-radius: 9px;
        background: linear-gradient(135deg, #785240 0%, #52372b 100%);
        border: 1.5px solid #ecc086;
        color: #fffaf2;
        font-weight: 700;
        letter-spacing: 0.2px;
        box-shadow: 0 8px 20px rgba(0, 0, 0, 0.65);
        transition: all 0.2s ease;
      }

      .book-split-dialog .rent-confirm-btn:hover {
        background: linear-gradient(135deg, #8c614c 0%, #634334 100%);
        box-shadow: 0 10px 24px rgba(0, 0, 0, 0.8), 0 0 16px rgba(236, 192, 134, 0.38);
        transform: translateY(-1px);
      }

      .book-split-dialog .wishlist-toggle-btn {
        flex: 1;
        min-width: 155px;
        margin-top: 0;
        padding: 11px 14px;
        border-radius: 9px;
        background: rgba(24, 19, 15, 0.95);
        border: 1px solid var(--border-brown);
        color: var(--text-cream);
        font-weight: 600;
        transition: all 0.2s ease;
      }

      .book-split-dialog .wishlist-toggle-btn:hover {
        border-color: var(--accent-primary);
        background: rgba(46, 35, 27, 0.95);
      }

      .book-split-dialog .wishlist-toggle-btn.active {
        border-color: #8ee087;
        background: rgba(75, 181, 67, 0.16);
        color: #9ff098;
      }

      /* ================= RIGHT PANEL: INTERACTIVE 3D SHOWCASE STAGE ================= */
      .book-split-dialog .book-split-right {
        position: relative;
        background: #080605;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 24px;
        overflow: hidden;
      }

      .book-stage-ambient-bg {
        position: absolute;
        inset: -40px;
        background-size: cover;
        background-position: center;
        filter: blur(46px) brightness(0.38) saturate(1.45);
        transform: scale(1.18);
        z-index: 0;
        pointer-events: none;
        transition: background-image 0.4s ease;
      }

      .book-stage-vignette {
        position: absolute;
        inset: 0;
        background:
          radial-gradient(circle at 50% 45%, rgba(255, 224, 184, 0.12) 0%, rgba(8, 6, 5, 0.78) 68%, rgba(4, 3, 2, 0.96) 100%);
        z-index: 1;
        pointer-events: none;
      }

      .book-stage-pedestal {
        position: absolute;
        bottom: 64px;
        width: 280px;
        height: 38px;
        border-radius: 50%;
        background: radial-gradient(ellipse at center, rgba(230, 178, 115, 0.26) 0%, rgba(0, 0, 0, 0.85) 68%, transparent 100%);
        filter: blur(8px);
        z-index: 1;
        pointer-events: none;
      }

      .book-stage-showcase {
        position: relative;
        z-index: 2;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 16px;
        width: 100%;
        height: 100%;
        perspective: 1100px;
      }

      .book-3d-object {
        position: relative;
        display: inline-flex;
        border-radius: 4px 12px 12px 4px;
        transform-style: preserve-3d;
        transform: rotateY(-12deg) rotateX(3deg);
        transition: transform 0.22s ease-out, box-shadow 0.35s ease;
        cursor: grab;
        box-shadow:
          7px 0 0 #e6dec8,
          11px 0 0 #8c6239,
          -18px 26px 52px rgba(0, 0, 0, 0.94),
          0 0 42px rgba(0, 0, 0, 0.8);
      }

      .book-3d-object.mode-flat {
        transform: rotateY(0deg) rotateX(0deg) scale(1);
        border-radius: 10px;
        box-shadow: 0 24px 60px rgba(0, 0, 0, 0.95), 0 0 28px rgba(230, 178, 115, 0.22);
      }

      .book-3d-object.mode-zoom {
        transform: rotateY(0deg) rotateX(0deg) scale(1.14);
        border-radius: 10px;
        box-shadow: 0 30px 75px rgba(0, 0, 0, 0.98), 0 0 34px rgba(230, 178, 115, 0.3);
      }

      .book-3d-cover-img {
        display: block;
        max-width: min(400px, 76vw);
        max-height: 70vh;
        width: auto;
        height: auto;
        object-fit: contain;
        border-radius: inherit;
        border: 1px solid rgba(255, 240, 220, 0.22);
      }

      .book-3d-spine-lighting {
        position: absolute;
        inset: 0;
        border-radius: inherit;
        pointer-events: none;
        background:
          linear-gradient(
            90deg,
            rgba(255, 255, 255, 0.3) 0%,
            rgba(0, 0, 0, 0.48) 3.4%,
            rgba(255, 255, 255, 0.18) 6%,
            rgba(0, 0, 0, 0.08) 9.5%,
            transparent 20%,
            rgba(255, 255, 255, 0.08) 84%,
            rgba(0, 0, 0, 0.24) 100%
          );
      }

      .book-3d-object.mode-flat .book-3d-spine-lighting,
      .book-3d-object.mode-zoom .book-3d-spine-lighting {
        opacity: 0.25;
      }

      .book-3d-glare {
        position: absolute;
        inset: 0;
        border-radius: inherit;
        pointer-events: none;
        background: radial-gradient(circle at var(--glare-x, 30%) var(--glare-y, 25%), rgba(255, 248, 232, 0.22) 0%, transparent 58%);
        opacity: 0.75;
        transition: opacity 0.25s ease;
      }

      .book-stage-controls {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 5px;
        border-radius: 999px;
        background: rgba(14, 11, 9, 0.84);
        backdrop-filter: blur(10px);
        border: 1px solid rgba(186, 134, 78, 0.5);
        box-shadow: 0 10px 26px rgba(0, 0, 0, 0.8);
      }

      .stage-mode-btn {
        background: transparent;
        border: none;
        color: var(--text-muted);
        padding: 5px 12px;
        border-radius: 999px;
        font-family: 'Montserrat', sans-serif;
        font-size: 0.72rem;
        font-weight: 700;
        cursor: pointer;
        transition: all 0.2s ease;
      }

      .stage-mode-btn:hover { color: var(--text-cream); }

      .stage-mode-btn.active {
        background: var(--btn-brown);
        color: #f7dfb9;
        box-shadow: 0 0 10px rgba(217, 155, 82, 0.35);
      }

      .book-stage-caption-pill {
        font-size: 0.72rem;
        color: #cbbba6;
        letter-spacing: 0.3px;
      }

      .book-stage-caption-pill strong { color: #f3c68f; }

      /* ================= CHAPTERS ONLY READER VIEW ================= */
      .chapter-reader-box { display: flex; flex-direction: column; gap: 12px; margin-top: 8px; }
      .chapter-reader-header {
        display: flex; justify-content: space-between; align-items: center; gap: 10px;
        padding-bottom: 10px; border-bottom: 1px solid rgba(140, 98, 57, 0.45);
      }
      .chapter-list {
        display: flex; flex-direction: column; gap: 8px; overflow-y: auto;
        max-height: calc(92vh - 210px); padding-right: 4px;
      }
      .chapter-item-card {
        background: rgba(22, 18, 15, 0.95); border: 1px solid var(--border-brown);
        border-radius: 8px; padding: 11px 14px; display: flex; justify-content: space-between; align-items: center; gap: 12px;
        cursor: pointer; transition: border-color 0.2s ease, background 0.2s ease;
      }
      .chapter-item-card:hover {
        border-color: var(--accent-primary);
        background: rgba(38, 29, 22, 0.96);
      }
      .chapter-item-title { font-size: 0.9rem; font-weight: 700; color: var(--text-cream); }
      .chapter-content-box {
        background: rgba(22, 18, 15, 0.96);
        border: 1px solid var(--border-brown);
        border-radius: 10px;
        padding: 16px 18px;
        max-height: calc(92vh - 230px);
        overflow-y: auto;
        white-space: pre-wrap;
        line-height: 1.65;
        font-size: 0.88rem;
        color: #e8e1d5;
      }

      /* ================= DEDICATED COMMENTS & RATINGS VIEW ================= */
      .reviews-view-summary-box {
        display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px;
        background: rgba(22, 18, 15, 0.96); border: 1px solid var(--border-brown);
        border-radius: 10px; padding: 12px 16px; margin-bottom: 14px;
      }
      .reviews-summary-left { display: flex; align-items: center; gap: 12px; }
      .reviews-big-score { font-size: 1.65rem; font-weight: 700; color: #d99b52; line-height: 1; }
      .reviews-summary-stars { color: #d99b52; font-size: 0.95rem; letter-spacing: 1px; margin-bottom: 2px; }
      .reviews-summary-sub { font-size: 0.76rem; color: var(--text-muted); }
      .reviews-book-mini-tag { font-size: 0.76rem; color: var(--text-muted); text-align: right; }
      .reviews-book-mini-tag strong { display: block; color: var(--text-cream); font-size: 0.86rem; }
      .review-form-box {
        background: rgba(22, 18, 15, 0.95); border: 1px solid var(--border-brown);
        border-radius: 10px; padding: 14px 16px; display: flex; flex-direction: column; gap: 10px; margin-bottom: 14px;
      }
      .review-composer-profile {
        display: flex; align-items: center; gap: 10px; padding-bottom: 8px;
        border-bottom: 1px solid rgba(140, 98, 57, 0.28);
      }
      .review-composer-meta { display: flex; flex-direction: column; gap: 1px; }
      .review-composer-label { font-size: 0.68rem; text-transform: uppercase; letter-spacing: 0.5px; color: var(--text-muted); font-weight: 600; }
      .review-composer-username { font-size: 0.84rem; font-weight: 700; font-family: monospace; color: var(--text-cream); }
      .review-avatar-circle {
        width: 38px; height: 38px; border-radius: 50%; border: 1.5px solid var(--border-brown);
        background: rgba(35, 28, 22, 0.95); overflow: hidden; flex-shrink: 0;
        display: inline-flex; align-items: center; justify-content: center; color: var(--text-muted);
      }
      .review-avatar-circle.sm { width: 34px; height: 34px; }
      .review-avatar-circle img { width: 100%; height: 100%; object-fit: cover; display: block; }
      .review-form-top { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; }
      .review-star-picker { display: inline-flex; align-items: center; gap: 4px; }
      .review-star-btn {
        background: none; border: none; font-size: 1.5rem; line-height: 1;
        color: rgba(191, 161, 129, 0.35); cursor: pointer; padding: 2px 3px;
        transition: transform 0.15s ease, color 0.15s ease;
      }
      .review-star-btn:hover { transform: scale(1.16); }
      .review-star-btn.active, .review-star-btn.hover-preview { color: #d99b52; }
      .review-rating-label { font-size: 0.78rem; font-weight: 600; color: var(--text-muted); }
      .review-textarea {
        width: 100%; min-height: 82px; resize: vertical; background: rgba(14, 11, 9, 0.96);
        border: 1px solid var(--border-brown); border-radius: 6px; padding: 10px 12px;
        color: var(--text-cream); font-family: 'Montserrat', sans-serif; font-size: 0.84rem;
        line-height: 1.5; outline: none; transition: border-color 0.2s ease, box-shadow 0.2s ease;
      }
      .review-textarea::placeholder { color: #7a6a60; }
      .review-textarea:focus { border-color: var(--accent-primary); box-shadow: 0 0 8px var(--accent-glow); }
      .review-form-footer { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; }
      .review-form-msg { font-size: 0.78rem; font-weight: 600; color: var(--status-err); min-height: 16px; }
      .review-form-msg.ok { color: var(--status-ok); }
      .review-form-actions { display: flex; align-items: center; gap: 8px; margin-left: auto; }
      .review-submit-btn {
        background: var(--btn-brown); border: 1px solid var(--border-brown); color: var(--text-cream);
        padding: 8px 16px; border-radius: 6px; font-family: 'Montserrat', sans-serif;
        font-size: 0.8rem; font-weight: 700; cursor: pointer; transition: all 0.2s ease;
      }
      .review-submit-btn:hover { background: var(--btn-brown-hover); border-color: var(--accent-primary); box-shadow: 0 0 10px var(--accent-glow); }
      .review-cancel-btn {
        background: transparent; border: 1px solid var(--border-brown); color: var(--text-muted);
        padding: 8px 12px; border-radius: 6px; font-family: 'Montserrat', sans-serif;
        font-size: 0.78rem; font-weight: 600; cursor: pointer; transition: all 0.2s ease;
      }
      .review-cancel-btn:hover { color: var(--text-cream); border-color: var(--accent-primary); }
      .reviews-list-scroll { flex: 1; overflow-y: auto; padding-right: 4px; display: flex; flex-direction: column; gap: 10px; }
      .review-empty-state {
        text-align: center; padding: 26px 16px; background: rgba(20, 17, 14, 0.75);
        border: 1px dashed rgba(140, 98, 57, 0.45); border-radius: 8px; font-size: 0.84rem; color: var(--text-muted);
      }
      .review-card {
        background: rgba(20, 16, 13, 0.94); border: 1px solid rgba(140, 98, 57, 0.45);
        border-radius: 8px; padding: 12px 14px; display: flex; flex-direction: column; gap: 8px;
      }
      .review-card-top { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; }
      .review-author-group { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
      .review-author-identity { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
      .review-author-user { font-size: 0.86rem; font-weight: 700; color: var(--text-cream); font-family: monospace; }
      .review-verified-pill {
        font-size: 0.65rem; font-weight: 700; padding: 2px 7px; border-radius: 4px;
        background: rgba(75, 181, 67, 0.14); border: 1px solid var(--status-ok);
        color: var(--status-ok); text-transform: uppercase; letter-spacing: 0.4px;
      }
      .review-meta-right { display: flex; align-items: center; gap: 8px; }
      .review-card-stars { color: #d99b52; font-size: 0.85rem; letter-spacing: 1px; }
      .review-card-date { font-size: 0.72rem; color: var(--text-muted); }
      .review-card-comment {
        font-size: 0.84rem; color: #ddd6cb; line-height: 1.55;
        white-space: pre-wrap; word-break: break-word; padding-left: 48px;
      }
      @media (max-width: 520px) { .review-card-comment { padding-left: 0; } }
      .review-card-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 2px; }
      .review-mini-btn {
        background: rgba(35, 27, 21, 0.9); border: 1px solid rgba(140, 98, 57, 0.6);
        color: var(--text-muted); padding: 3px 9px; border-radius: 4px;
        font-family: 'Montserrat', sans-serif; font-size: 0.7rem; font-weight: 600;
        cursor: pointer; transition: all 0.2s ease;
      }
      .review-mini-btn:hover { color: var(--text-cream); border-color: var(--accent-primary); }
      .review-mini-btn.danger:hover { border-color: var(--status-err); color: var(--status-err); }
    `;
    document.head.appendChild(style);
  }

  injectBookDisplayStyles();

  /* ================= INTERACTIVE 3D TILT & STAGE VIEW HANDLERS ================= */
  window.handleBook3DTilt = function (event) {
    if (stageViewMode !== '3d') return;
    const card = document.getElementById('book-3d-object');
    if (!card) return;
    const rect = card.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const pctX = Math.max(0, Math.min(1, x / rect.width));
    const pctY = Math.max(0, Math.min(1, y / rect.height));
    const rotateY = (pctX - 0.5) * 28 - 6;
    const rotateX = (0.5 - pctY) * 20;
    card.style.transform = `rotateY(${rotateY.toFixed(1)}deg) rotateX(${rotateX.toFixed(1)}deg) scale(1.03)`;
    card.style.setProperty('--glare-x', `${(pctX * 100).toFixed(0)}%`);
    card.style.setProperty('--glare-y', `${(pctY * 100).toFixed(0)}%`);
  };

  window.resetBook3DTilt = function () {
    const card = document.getElementById('book-3d-object');
    if (!card) return;
    card.style.transform = '';
    card.style.setProperty('--glare-x', '30%');
    card.style.setProperty('--glare-y', '25%');
  };

  window.setBookStageViewMode = function (mode) {
    stageViewMode = mode || '3d';
    const card = document.getElementById('book-3d-object');
    if (card) {
      card.style.transform = '';
      card.classList.remove('mode-flat', 'mode-zoom');
      if (stageViewMode === 'flat') card.classList.add('mode-flat');
      if (stageViewMode === 'zoom') card.classList.add('mode-zoom');
    }
    document.querySelectorAll('.stage-mode-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.mode === stageViewMode);
    });
  };

  window.getBookPricingTiers = function (book) {
    if (
      typeof window.normalizeBookPricingTiers === 'function' &&
      book &&
      Array.isArray(book.pricing) &&
      book.pricing.length > 0
    ) {
      return window.normalizeBookPricingTiers(book.pricing);
    }
    if (book && Array.isArray(book.pricing) && book.pricing.length > 0) {
      return book.pricing.map((p) => {
        const dur = p.duration || `${p.days || 7} Days`;
        const isMonth = /month/i.test(dur);
        return {
          duration: dur,
          days: parseInt(p.days, 10) || (isMonth ? 30 : parseInt(dur, 10) || 7),
          price: Number(p.price) || 0
        };
      });
    }
    return [
      { duration: '7 Days', days: 7, price: 85 },
      { duration: '15 Days', days: 15, price: 150 },
      { duration: '30 Days', days: 30, price: 250 },
      { duration: '60 Days', days: 60, price: 450 },
      { duration: '90 Days', days: 90, price: 600 }
    ];
  };

  window.ensureBookModalDOM = function () {
    if (document.getElementById('book-split-modal')) return;
    const modal = document.createElement('div');
    modal.id = 'book-split-modal';
    modal.className = 'book-split-modal';
    document.body.appendChild(modal);
  };

  function getNavigableCatalogBooks() {
    const catalog = typeof getCatalog === 'function' ? getCatalog() : [];
    return catalog.filter(
      (b) =>
        b &&
        b.available !== false &&
        (typeof isAllowedForAge === 'function' ? isAllowedForAge(b) : true)
    );
  }

  function matchesBookKey(book, key) {
    if (!book || key === undefined || key === null) return false;
    if (typeof window.booksMatchId === 'function') {
      return window.booksMatchId(book, key);
    }
    const target = String(key).trim().toUpperCase();
    return (
      String(book.bookId || '').trim().toUpperCase() === target ||
      String(book.id || '').trim().toUpperCase() === target
    );
  }

  function getBookReviewKey(book) {
    if (!book) return 'BK-001';
    if (typeof getCleanBookId === 'function') {
      return getCleanBookId(book).toUpperCase();
    }
    const raw = String(book.bookId || '').trim().toUpperCase();
    if (raw.startsWith('BK-')) return raw;
    const digits = String(book.id || 1).replace(/\D/g, '') || '1';
    return `BK-${digits.padStart(3, '0')}`;
  }

  function escapeReviewHTML(str) {
    const div = document.createElement('div');
    div.textContent = String(str === undefined || str === null ? '' : str);
    return div.innerHTML;
  }

  function escapeReviewAttr(str) {
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, '&' + 'amp;')
      .replace(/"/g, '&' + 'quot;')
      .replace(/'/g, '&' + '#39;')
      .replace(/</g, '&' + 'lt;')
      .replace(/>/g, '&' + 'gt;');
  }

  function formatNumberedChapterHeading(ch, idx = 0) {
    const num =
      Number(
        ch &&
          (ch.number || ch.chapterNumber || ch.index)
      ) || idx + 1;
    const rawTitle = String(
      (ch && (ch.title || ch.chapterTitle || ch.name || ch.label)) || ''
    ).trim();
    const cleanedTitle =
      rawTitle
        .replace(/^(?:chapter|episode|part|kabanata)\s*(?:#\s*)?(?:\d+|[ivxlcdm]+)\s*[:.\-–—]?\s*/i, '')
        .trim() || `Chapter ${num}`;
    return `Chapter ${num}: ${cleanedTitle}`;
  }

  function formatStarsString(ratingValue) {
    const rounded = Math.max(0, Math.min(5, Math.round(Number(ratingValue) || 0)));
    return '★'.repeat(rounded) + '☆'.repeat(5 - rounded);
  }

  function formatReviewDate(ts) {
    if (!ts) return '';
    if (typeof window.formatLocalDateTime === 'function') {
      return window.formatLocalDateTime(ts);
    }
    const d = new Date(ts);
    if (isNaN(d.getTime())) return String(ts);
    return d.toLocaleString('en-PH', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  }

  function getReviewDefaultAvatarSVG() {
    return `
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
        <circle cx="12" cy="7" r="4"></circle>
      </svg>
    `;
  }

  function resolveCommenterAvatar(username, customerId, fallbackPhoto) {
    const rawUser = String(username || '').trim();
    const cleanUser = rawUser.replace(/^@+/, '');
    const normUser = cleanUser.replace(/_/g, ' ').toLowerCase();
    const normId = String(customerId || '').trim().toUpperCase();

    const directKeys = [
      rawUser ? `haraya_avatar_${rawUser}` : '',
      cleanUser ? `haraya_avatar_${cleanUser}` : '',
      cleanUser ? `haraya_avatar_@${cleanUser}` : ''
    ].filter(Boolean);

    for (let i = 0; i < directKeys.length; i++) {
      try {
        const val = localStorage.getItem(directKeys[i]);
        if (val) return val;
      } catch (e) {}
    }

    let combined = [];
    try {
      const storeUsers = typeof getRegisteredUsers === 'function' ? getRegisteredUsers() : [];
      const localReg = JSON.parse(localStorage.getItem('haraya_registered_users') || '[]');
      const localProf = JSON.parse(localStorage.getItem('haraya_user_profiles') || '[]');
      combined = [...localProf, ...localReg, ...storeUsers];
    } catch (e) {}

    const matchedUser = combined.find((u) => {
      if (!u) return false;
      const uNorm = String(u.username || '').replace(/^@+/, '').replace(/_/g, ' ').trim().toLowerCase();
      const uId = String(u.customerId || u.userId || '').trim().toUpperCase();
      return (normUser && uNorm === normUser) || (normId && uId === normId);
    });

    if (matchedUser && matchedUser.photo) return matchedUser.photo;
    return fallbackPhoto || '';
  }

  window.handleReviewAvatarError = function (imgEl) {
    if (!imgEl) return;
    const currentSrc = imgEl.getAttribute('src') || '';
    const match = currentSrc.match(/avatar-\d+\.jpg$/i);
    if (match) {
      const file = match[0];
      const idx = parseInt(imgEl.dataset.fallbackIdx || '0', 10);
      if (idx < REVIEW_AVATAR_DIRS.length) {
        let nextIdx = idx;
        let candidate = REVIEW_AVATAR_DIRS[nextIdx] + file;
        if (candidate === currentSrc && nextIdx + 1 < REVIEW_AVATAR_DIRS.length) {
          nextIdx += 1;
          candidate = REVIEW_AVATAR_DIRS[nextIdx] + file;
        }
        imgEl.dataset.fallbackIdx = String(nextIdx + 1);
        if (candidate !== currentSrc) {
          imgEl.src = candidate;
          return;
        }
      }
    }
    const parent = imgEl.parentElement;
    if (parent) parent.innerHTML = getReviewDefaultAvatarSVG();
  };

  function buildReviewAvatarHTML(photoSrc, cleanUsername, extraClass) {
    const cls = 'review-avatar-circle' + (extraClass ? ' ' + extraClass : '');
    if (photoSrc) {
      return `
        <span class="${cls}">
          <img src="${escapeReviewAttr(photoSrc)}" alt="@${escapeReviewAttr(cleanUsername || 'Reader')}" onerror="handleReviewAvatarError(this)">
        </span>
      `;
    }
    return `<span class="${cls}">${getReviewDefaultAvatarSVG()}</span>`;
  }

  function getReviewAuthorInfo() {
    let baseInfo;
    if (typeof getCheckoutCustomerInfo === 'function') {
      baseInfo = getCheckoutCustomerInfo();
    } else {
      const username = (sessionStorage.getItem('loggedInUser') || 'Reader').trim();
      const firstName = sessionStorage.getItem('loggedInFirstName') || '';
      const lastName = sessionStorage.getItem('loggedInLastName') || '';
      baseInfo = {
        customerId: String(sessionStorage.getItem('loggedInCustomerId') || 'CUST-001').toUpperCase(),
        username: username,
        fullName: `${firstName} ${lastName}`.trim() || username
      };
    }
    const cleanUsername = String(baseInfo.username || 'Reader').replace(/^@+/, '');
    const photo = resolveCommenterAvatar(cleanUsername, baseInfo.customerId, '');
    return { ...baseInfo, username: cleanUsername, photo: photo };
  }

  function hasCustomerRentedBook(book, customerId, username) {
    const normCustId = String(customerId || '').trim().toUpperCase();
    const normUser = String(username || '').replace(/^@/, '').trim().toLowerCase();

    if (typeof userLib !== 'undefined' && Array.isArray(userLib.rentals)) {
      if (userLib.rentals.some((r) => r && matchesBookKey(book, r.bookId))) return true;
    }

    const orders = typeof getOrders === 'function' ? getOrders() : [];
    if (Array.isArray(orders)) {
      const matched = orders.some((o) => {
        if (!o || !matchesBookKey(book, o.bookId)) return false;
        const oCust = String(o.customerId || '').trim().toUpperCase();
        const oUser = String(o.username || '').replace(/^@/, '').trim().toLowerCase();
        return (normCustId && oCust === normCustId) || (normUser && oUser === normUser);
      });
      if (matched) return true;
    }
    return false;
  }

  function splitTxtLinesToChapters(rawText) {
    const cleanText = String(rawText || '').replace(/\r\n/g, '\n');
    const lines = cleanText
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    return lines.map((lineText, idx) => ({
      number: idx + 1,
      title: lineText,
      body: lineText
    }));
  }

  function findMatchingSubmissionForBook(book) {
    if (!book) return null;
    let subs = [];
    if (typeof window.getBookSubmissions === 'function') {
      subs = window.getBookSubmissions();
    } else {
      try {
        subs = JSON.parse(localStorage.getItem(SUBMISSIONS_STORAGE_KEY) || '[]');
      } catch (e) {}
    }
    if (!Array.isArray(subs)) return null;

    const bookTitleNorm = String(book.title || '').trim().toLowerCase();
    const bookIdNorm = String(book.bookId || book.id || '').trim().toUpperCase();

    return (
      subs.find((s) => {
        if (!s) return false;
        const sPubId = String(s.publishedBookId || s.bookId || '').trim().toUpperCase();
        const sSubId = String(s.submissionId || '').trim().toUpperCase();
        const sTitle = String(s.title || '').trim().toLowerCase();
        return (
          (bookIdNorm && (sPubId === bookIdNorm || sSubId === bookIdNorm)) ||
          (bookTitleNorm && sTitle === bookTitleNorm)
        );
      }) || null
    );
  }

  function getChaptersForBook(book) {
    if (!book) return [];

    // 1. Direct chapters array on the book
    if (Array.isArray(book.chapters) && book.chapters.length > 0) {
      return book.chapters.map((ch, idx) => {
        if (typeof ch === 'string') {
          const line = ch.trim();
          return { number: idx + 1, title: line || `Chapter ${idx + 1}`, body: line };
        }
        const label = ch.title || ch.label || ch.name || `Chapter ${idx + 1}`;
        return {
          number: ch.number || ch.index || idx + 1,
          title: label,
          body: ch.body || label
        };
      });
    }

    // 2. Direct .txt / manuscript text on the book (line-by-line)
    const directTxt = book.manuscriptText || book.chaptersTxt || book.txtContent || '';
    if (String(directTxt).trim()) {
      const fromBookTxt = splitTxtLinesToChapters(directTxt);
      if (fromBookTxt.length > 0) return fromBookTxt;
    }

    // 3. Matching customer submission record (chapters or manuscriptText)
    const matchedSub = findMatchingSubmissionForBook(book);
    if (matchedSub) {
      if (Array.isArray(matchedSub.chapters) && matchedSub.chapters.length > 0) {
        return matchedSub.chapters.map((ch, idx) => {
          if (typeof ch === 'string') {
            const line = ch.trim();
            return { number: idx + 1, title: line || `Chapter ${idx + 1}`, body: line };
          }
          const label = ch.title || ch.label || ch.name || `Chapter ${idx + 1}`;
          return {
            number: ch.number || ch.index || idx + 1,
            title: label,
            body: ch.body || label
          };
        });
      }
      const subTxt = matchedSub.manuscriptText || matchedSub.chaptersTxt || '';
      if (String(subTxt).trim()) {
        const fromSubTxt = splitTxtLinesToChapters(subTxt);
        if (fromSubTxt.length > 0) return fromSubTxt;
      }
    }

    // 4. Pending developer .txt upload if currently in-memory
    if (
      window.devPendingBookTxtData &&
      Array.isArray(window.devPendingBookTxtData.chapters) &&
      window.devPendingBookTxtData.chapters.length > 0
    ) {
      return window.devPendingBookTxtData.chapters.map((ch, idx) => ({
        number: ch.number || ch.index || idx + 1,
        title: ch.title || ch.label || `Chapter ${idx + 1}`,
        body: ch.body || ch.title || ''
      }));
    }

    return [];
  }

  function isBookActivelyRentedByCustomer(book) {
    if (!book) return false;
    const bookKey = String(book.bookId || book.id || '');
    if (typeof getActiveRentedBooksForUser === 'function' && typeof getCatalog === 'function') {
      const activeBooks = getActiveRentedBooksForUser(getCatalog());
      if (Array.isArray(activeBooks) && activeBooks.some((ab) => matchesBookKey(ab, bookKey))) return true;
    }
    const now = Date.now();
    if (typeof userLib !== 'undefined' && Array.isArray(userLib.rentals)) {
      return userLib.rentals.some(
        (r) => r && matchesBookKey(book, r.bookId) && (!r.expiresAt || r.expiresAt > now)
      );
    }
    return false;
  }

  window.openRentedChapterDetail = function (idx) {
    if (!activeModalBook) return;
    const chapters = getChaptersForBook(activeModalBook);
    if (!chapters.length) return;
    const safeIdx = Math.max(0, Math.min(chapters.length - 1, Number(idx) || 0));
    activeChapterReaderIndex = safeIdx;
    window.openBookChaptersOnlyView();
  };

  window.backToChapterRows = function () {
    activeChapterReaderIndex = null;
    window.openBookChaptersOnlyView();
  };

  window.openBookChaptersOnlyView = async function () {
    const leftPanel = document.querySelector('#book-split-modal .book-split-left');
    if (!leftPanel || !activeModalBook) return;

    const b = activeModalBook;
    const bookTitle = b.title || 'Untitled Book';
    let chapters = getChaptersForBook(b);

    // Fetch full chapters on demand from server if not yet loaded on this lightweight catalog record
    if (
      chapters.length === 0 &&
      !b._chaptersFetched &&
      typeof window.fetchBookChapters === 'function'
    ) {
      leftPanel.innerHTML = `
        <div class="book-detail-scroll">
          <div class="receipt-top-bar">
            <button type="button" class="receipt-back-btn" onclick="renderBookModalContent()">← Back to Book Details</button>
            <span class="receipt-step-tag">LOADING CHAPTERS...</span>
          </div>
          <h2 class="receipt-heading">${escapeReviewHTML(bookTitle)}</h2>
          <p class="receipt-subtext">Fetching chapters from server...</p>
        </div>
      `;
      syncBookNavArrowsVisibility();

      const fetched = await window.fetchBookChapters(b.bookId || b.id);
      b._chaptersFetched = true;
      if (fetched) {
        if (Array.isArray(fetched.chapters) && fetched.chapters.length > 0) {
          b.chapters = fetched.chapters;
        }
        if (fetched.txtContent) {
          b.txtContent = fetched.txtContent;
        }
      }
      if (!activeModalBook || activeModalBook !== b) return;
      chapters = getChaptersForBook(b);
    }

    if (activeChapterReaderIndex !== null && chapters[activeChapterReaderIndex]) {
      const ch = chapters[activeChapterReaderIndex];
      const chapterHeading = formatNumberedChapterHeading(ch, activeChapterReaderIndex);
      leftPanel.innerHTML = `
        <div class="book-detail-scroll">
          <div class="receipt-top-bar">
            <button type="button" class="receipt-back-btn" onclick="backToChapterRows()">← Back to Chapters (${chapters.length})</button>
            <span class="receipt-step-tag">${escapeReviewHTML(bookTitle)}</span>
          </div>
          <h2 class="receipt-heading">${escapeReviewHTML(chapterHeading)}</h2>
          <p class="receipt-subtext">${escapeReviewHTML(bookTitle)}</p>
          <div class="chapter-reader-box">
            <div class="chapter-reader-header">
              <span class="detail-label">${escapeReviewHTML(chapterHeading)}</span>
              <span class="status-badge ok">Active Rental</span>
            </div>
            <div class="chapter-content-box">${escapeReviewHTML(ch.body || chapterHeading)}</div>
            <div style="display:flex; justify-content:space-between; gap:10px; margin-top:4px;">
              <button type="button" class="receipt-back-btn" ${activeChapterReaderIndex === 0 ? 'disabled' : ''} onclick="openRentedChapterDetail(${activeChapterReaderIndex - 1})">← Previous</button>
              <button type="button" class="receipt-back-btn" ${activeChapterReaderIndex >= chapters.length - 1 ? 'disabled' : ''} onclick="openRentedChapterDetail(${activeChapterReaderIndex + 1})">Next →</button>
            </div>
          </div>
        </div>
      `;
      syncBookNavArrowsVisibility();
      return;
    }

    activeChapterReaderIndex = null;
    leftPanel.innerHTML = `
      <div class="book-detail-scroll">
        <div class="receipt-top-bar">
          <button type="button" class="receipt-back-btn" onclick="renderBookModalContent()">← Back to Book Details</button>
          <span class="receipt-step-tag">CHAPTERS (${chapters.length})</span>
        </div>
        <h2 class="receipt-heading">${escapeReviewHTML(bookTitle)}</h2>
        <p class="receipt-subtext">Active rental access — chapter list.</p>
        <div class="chapter-reader-box">
          <div class="chapter-reader-header">
            <span class="detail-label">Chapters</span>
            <span class="status-badge ok">Active Rental</span>
          </div>
          <div class="chapter-list">
            ${
              chapters.length === 0
                ? `<div class="chapter-item-card"><div><div class="chapter-item-title">No chapters found for this book.</div></div></div>`
                : chapters
                    .map(
                      (ch, idx) => `
                  <div class="chapter-item-card" onclick="openRentedChapterDetail(${idx})">
                    <div class="chapter-item-title">${escapeReviewHTML(formatNumberedChapterHeading(ch, idx))}</div>
                    <span class="detail-label">Open ›</span>
                  </div>
                `
                    )
                    .join('')
            }
          </div>
        </div>
      </div>
    `;
    syncBookNavArrowsVisibility();
  };

  function loadAllBookReviewsMap() {
    let fromLocal = {};
    try {
      const raw = localStorage.getItem(BOOK_REVIEWS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          fromLocal = parsed;
        }
      }
    } catch (e) {}

    let fromStore = {};
    if (typeof window.getReviews === 'function') {
      const storeVal = window.getReviews();
      if (storeVal && typeof storeVal === 'object' && !Array.isArray(storeVal)) {
        fromStore = storeVal;
      }
    }

    const merged = { ...fromLocal };
    Object.entries(fromStore).forEach(([bookKey, list]) => {
      if (!Array.isArray(list)) return;
      const existingList = Array.isArray(merged[bookKey]) ? merged[bookKey] : [];
      const byId = new Map();
      existingList.forEach((r) => {
        if (r && r.id) byId.set(String(r.id), r);
      });
      list.forEach((r) => {
        if (!r) return;
        const id = r.id ? String(r.id) : `REV-${Date.now()}-${Math.random()}`;
        const prev = byId.get(id);
        byId.set(id, prev ? { ...prev, ...r } : r);
      });
      merged[bookKey] = Array.from(byId.values());
    });

    return merged;
  }

  function saveAllBookReviewsMap(mapObj) {
    const cleanMap =
      mapObj && typeof mapObj === 'object' && !Array.isArray(mapObj) ? mapObj : {};
    try {
      localStorage.setItem(BOOK_REVIEWS_STORAGE_KEY, JSON.stringify(cleanMap));
    } catch (e) {}

    if (typeof window.saveReviews === 'function') {
      Promise.resolve(window.saveReviews(cleanMap)).catch(() => {});
    } else {
      const apiBase =
        window.HARAYA_API_BASE ||
        (window.location && window.location.protocol.startsWith('http')
          ? window.location.origin
          : 'http://localhost:3000');
      fetch(`${apiBase}/api/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cleanMap)
      }).catch(() => {});
    }
  }

  window.getReviewsForBook = function (book) {
    const map = loadAllBookReviewsMap();
    const key = getBookReviewKey(book);
    const list = Array.isArray(map[key]) ? map[key] : [];
    return list
      .filter((r) => r && !r.hidden && !r.removedByDev && !r.deletedByCustomer)
      .sort((a, b) => (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0));
  };

  window.getBookRatingStats = function (book) {
    const reviews = window.getReviewsForBook(book);
    const count = reviews.length;
    if (count === 0) return { count: 0, average: 0, averageText: '0.0' };
    const sum = reviews.reduce((acc, r) => acc + (Number(r.rating) || 0), 0);
    const avg = sum / count;
    return { count: count, average: avg, averageText: avg.toFixed(1) };
  };

  function isReviewOwnedByCurrentUser(review, currentAuthor) {
    if (!review || !currentAuthor) return false;
    const rUser = String(review.username || '').replace(/^@/, '').trim().toLowerCase();
    const cUser = String(currentAuthor.username || '').replace(/^@/, '').trim().toLowerCase();
    const rId = String(review.customerId || '').trim().toUpperCase();
    const cId = String(currentAuthor.customerId || '').trim().toUpperCase();
    return (rUser && cUser && rUser === cUser) || (rId && cId && rId === cId);
  }

  /* ================= DEDICATED COMMENTS & RATINGS VIEW ================= */
  function updateStarPickerUI(previewValue) {
    const preview = Number(previewValue) || 0;
    const displayVal = preview || selectedReviewRating;
    const buttons = document.querySelectorAll('#book-review-star-picker .review-star-btn');
    buttons.forEach((btn) => {
      const val = parseInt(btn.getAttribute('data-star'), 10);
      btn.classList.toggle('active', val <= selectedReviewRating);
      btn.classList.toggle('hover-preview', preview > 0 && val <= preview);
    });
    const labelEl = document.getElementById('review-rating-label');
    if (labelEl) {
      labelEl.innerText = displayVal > 0 ? RATING_LABELS[displayVal] : 'Select a star rating (1–5)';
    }
  }

  window.previewReviewStar = function (starVal) { updateStarPickerUI(starVal); };

  window.selectReviewStar = function (starVal) {
    selectedReviewRating = Number(starVal) || 0;
    updateStarPickerUI(0);
    const msgEl = document.getElementById('review-form-msg');
    if (msgEl) {
      msgEl.className = 'review-form-msg';
      msgEl.innerText = '';
    }
  };

  window.openBookReviewsView = function (statusMsg) {
    const leftPanel = document.querySelector('#book-split-modal .book-split-left');
    if (!leftPanel || !activeModalBook) return;

    const b = activeModalBook;
    const reviews = window.getReviewsForBook(b);
    const stats = window.getBookRatingStats(b);
    const currentAuthor = getReviewAuthorInfo();
    const isEditing = Boolean(editingReviewId);

    leftPanel.innerHTML = `
      <div class="book-detail-scroll">
        <div class="receipt-top-bar">
          <button type="button" class="receipt-back-btn" onclick="returnFromBookReviews()">← Back to Book Details</button>
          <span class="receipt-step-tag">Comments & Ratings (${stats.count})</span>
        </div>

        <h2 class="receipt-heading">Ratings & Customer Feedback</h2>
        <p class="receipt-subtext">Rate this title and share your review with other readers.</p>

        <div class="reviews-view-summary-box">
          <div class="reviews-summary-left">
            <div class="reviews-big-score">${stats.count > 0 ? stats.averageText : '0.0'}</div>
            <div>
              <div class="reviews-summary-stars">${formatStarsString(stats.average)}</div>
              <div class="reviews-summary-sub">
                ${
                  stats.count > 0
                    ? `Based on ${stats.count} ${stats.count === 1 ? 'review' : 'reviews'}`
                    : 'No ratings yet — be the first!'
                }
              </div>
            </div>
          </div>
          <div class="reviews-book-mini-tag">
            <strong>${escapeReviewHTML(b.title)}</strong>
            <span>by ${escapeReviewHTML(b.author || 'Unknown Author')}</span>
          </div>
        </div>

        <form class="review-form-box" onsubmit="submitBookReview(event)">
          <div class="review-composer-profile">
            ${buildReviewAvatarHTML(currentAuthor.photo, currentAuthor.username, 'sm')}
            <div class="review-composer-meta">
              <span class="review-composer-label">${isEditing ? 'Editing comment as' : 'Commenting as'}</span>
              <span class="review-composer-username">@${escapeReviewHTML(currentAuthor.username)}</span>
            </div>
          </div>

          <div class="review-form-top">
            <div class="review-star-picker" id="book-review-star-picker" onmouseleave="previewReviewStar(0)">
              ${[1, 2, 3, 4, 5]
                .map(
                  (star) => `
                <button type="button"
                  class="review-star-btn ${star <= selectedReviewRating ? 'active' : ''}"
                  data-star="${star}"
                  onmouseenter="previewReviewStar(${star})"
                  onclick="selectReviewStar(${star})"
                  title="${RATING_LABELS[star]}"
                  aria-label="Rate ${star} out of 5">★</button>
              `
                )
                .join('')}
            </div>
            <span class="review-rating-label" id="review-rating-label">
              ${selectedReviewRating > 0 ? RATING_LABELS[selectedReviewRating] : 'Select a star rating (1–5)'}
            </span>
          </div>

          <textarea id="book-review-textarea" class="review-textarea" maxlength="600" placeholder="Share your thoughts about this book..."></textarea>

          <div class="review-form-footer">
            <span id="review-form-msg" class="review-form-msg ${statusMsg ? 'ok' : ''}">${escapeReviewHTML(statusMsg || '')}</span>
            <div class="review-form-actions">
              ${isEditing ? '<button type="button" class="review-cancel-btn" onclick="cancelEditBookReview()">Cancel</button>' : ''}
              <button type="submit" class="review-submit-btn">
                ${isEditing ? 'Update Feedback' : 'Post Feedback'}
              </button>
            </div>
          </div>
        </form>

        <div class="reviews-list-scroll">
          ${
            reviews.length === 0
              ? '<div class="review-empty-state">No customer comments yet. Leave a rating and review above!</div>'
              : reviews
                  .map((r) => {
                    const isOwn = isReviewOwnedByCurrentUser(r, currentAuthor);
                    const cleanUsername = String(r.username || r.fullName || 'Reader').replace(/^@+/, '');
                    const commenterPhoto = resolveCommenterAvatar(cleanUsername, r.customerId, r.photo || '');
                    const safeId = escapeReviewAttr(r.id);
                    return `
                      <div class="review-card">
                        <div class="review-card-top">
                          <div class="review-author-group">
                            ${buildReviewAvatarHTML(commenterPhoto, cleanUsername, '')}
                            <div class="review-author-identity">
                              <span class="review-author-user">@${escapeReviewHTML(cleanUsername)}</span>
                              ${r.verifiedReader ? '<span class="review-verified-pill">Verified Reader</span>' : ''}
                            </div>
                          </div>
                          <div class="review-meta-right">
                            <span class="review-card-stars" title="${r.rating}/5">${formatStarsString(r.rating)}</span>
                            <span class="review-card-date">${formatReviewDate(r.updatedAt || r.createdAt)}${r.edited ? ' (edited)' : ''}</span>
                          </div>
                        </div>
                        <div class="review-card-comment">${escapeReviewHTML(r.comment)}</div>
                        ${
                          isOwn
                            ? `
                          <div class="review-card-actions">
                            <button type="button" class="review-mini-btn" onclick="startEditBookReview('${safeId}')">Edit</button>
                            <button type="button" class="review-mini-btn danger" onclick="deleteBookReview('${safeId}')">Delete</button>
                          </div>
                        `
                            : ''
                        }
                      </div>
                    `;
                  })
                  .join('')
          }
        </div>
      </div>
    `;
    syncBookNavArrowsVisibility();
  };

  window.returnFromBookReviews = function () {
    editingReviewId = null;
    selectedReviewRating = 0;
    activeChapterReaderIndex = null;
    window.renderBookModalContent();
  };

  window.startEditBookReview = function (reviewId) {
    if (!activeModalBook) return;
    const reviews = window.getReviewsForBook(activeModalBook);
    const target = reviews.find((r) => r.id === reviewId);
    if (!target) return;
    editingReviewId = target.id;
    selectedReviewRating = Number(target.rating) || 5;
    window.openBookReviewsView('');
    const textarea = document.getElementById('book-review-textarea');
    if (textarea) {
      textarea.value = target.comment || '';
      textarea.focus();
    }
    updateStarPickerUI(0);
  };

  window.cancelEditBookReview = function () {
    editingReviewId = null;
    selectedReviewRating = 0;
    window.openBookReviewsView('');
  };

  window.deleteBookReview = function (reviewId) {
    if (!activeModalBook) return;
    if (!confirm('Delete your review for this book?')) return;
    const map = loadAllBookReviewsMap();
    const key = getBookReviewKey(activeModalBook);
    const currentList = Array.isArray(map[key]) ? map[key] : [];
    map[key] = currentList.map((r) =>
      r && r.id === reviewId
        ? { ...r, deletedByCustomer: true, hidden: true, deletedAt: Date.now() }
        : r
    );
    saveAllBookReviewsMap(map);
    if (editingReviewId === reviewId) {
      editingReviewId = null;
      selectedReviewRating = 0;
    }
    window.openBookReviewsView('Your feedback has been deleted.');
  };

  window.submitBookReview = function (event) {
    if (event) event.preventDefault();
    if (!activeModalBook) return;

    const textarea = document.getElementById('book-review-textarea');
    const msgEl = document.getElementById('review-form-msg');
    const commentText = (textarea ? textarea.value : '').trim();

    if (selectedReviewRating < 1 || selectedReviewRating > 5) {
      if (msgEl) {
        msgEl.className = 'review-form-msg';
        msgEl.innerText = 'Please select a star rating from 1 to 5.';
      }
      return;
    }

    if (!commentText) {
      if (msgEl) {
        msgEl.className = 'review-form-msg';
        msgEl.innerText = 'Please write a short comment before submitting.';
      }
      if (textarea) textarea.focus();
      return;
    }

    const author = getReviewAuthorInfo();
    const map = loadAllBookReviewsMap();
    const key = getBookReviewKey(activeModalBook);
    const list = Array.isArray(map[key]) ? map[key] : [];
    const now = Date.now();
    const verified = hasCustomerRentedBook(activeModalBook, author.customerId, author.username);

    let feedbackText = 'Thank you! Your feedback has been posted.';

    if (editingReviewId) {
      const idx = list.findIndex((r) => r.id === editingReviewId);
      if (idx > -1) {
        list[idx] = {
          ...list[idx],
          username: author.username,
          photo: author.photo || list[idx].photo || '',
          rating: selectedReviewRating,
          comment: commentText,
          verifiedReader: verified || list[idx].verifiedReader,
          updatedAt: now,
          edited: true
        };
        feedbackText = 'Your feedback has been updated.';
      }
    } else {
      list.unshift({
        id: `REV-${now}-${Math.floor(Math.random() * 1000)}`,
        bookId: key,
        customerId: author.customerId,
        username: author.username,
        fullName: author.fullName,
        photo: author.photo || '',
        rating: selectedReviewRating,
        comment: commentText,
        verifiedReader: verified,
        createdAt: now,
        updatedAt: now,
        edited: false,
        flagged: false,
        hidden: false
      });
    }

    map[key] = list;
    saveAllBookReviewsMap(map);
    editingReviewId = null;
    selectedReviewRating = 0;
    window.openBookReviewsView(feedbackText);
  };

  /* ================= SECTION-SCOPED ARROW NAVIGATION ================= */
  function extractBookKeyFromCard(card) {
    if (!card) return null;
    const parseFromOnclick = (el) => {
      if (!el) return null;
      const attr = el.getAttribute('onclick') || '';
      const match = attr.match(/(?:openBookDisplay|toggleWishlistCardCheck)\s*\(\s*['"]([^'"]+)['"]/);
      return match && match[1] ? match[1] : null;
    };
    const fromCard = parseFromOnclick(card);
    if (fromCard) return fromCard;
    const fromBtn = parseFromOnclick(card.querySelector('.card-action-btn'));
    if (fromBtn) return fromBtn;
    const titleEl = card.querySelector('.card-title-text');
    if (titleEl) {
      const titleText = titleEl.textContent.trim().toLowerCase();
      const found = getNavigableCatalogBooks().find(
        (b) => String(b.title || '').trim().toLowerCase() === titleText
      );
      if (found) return String(found.bookId || found.id);
    }
    return null;
  }

  if (!window.__harayaSectionCaptureBound) {
    window.__harayaSectionCaptureBound = true;
    document.addEventListener(
      'click',
      (e) => {
        const card = e.target && e.target.closest ? e.target.closest('.book-card-ref') : null;
        if (!card) return;
        const sectionContainer = card.closest('.horizontal-scroll, .books-full-grid');
        if (!sectionContainer) return;
        const cards = Array.from(sectionContainer.querySelectorAll('.book-card-ref'));
        const keys = cards.map(extractBookKeyFromCard).filter(Boolean);
        if (keys.length > 0) {
          pendingSectionBookKeys = keys;
          pendingSectionTimestamp = Date.now();
        }
      },
      true
    );
  }

  function getSectionNavigableBooks() {
    const allowed = getNavigableCatalogBooks();
    if (!Array.isArray(activeSectionBookKeys) || activeSectionBookKeys.length === 0) {
      return allowed;
    }
    const resolved = [];
    const seen = new Set();
    activeSectionBookKeys.forEach((key) => {
      const found = allowed.find((b) => matchesBookKey(b, key));
      if (found) {
        const canon = String(found.bookId || found.id).toUpperCase();
        if (!seen.has(canon)) {
          seen.add(canon);
          resolved.push(found);
        }
      }
    });
    return resolved.length > 0 ? resolved : allowed;
  }

  function resolveBookPublishedYear(book) {
    if (!book) return 'N/A';
    if (book.published) return book.published;
    if (book.publishedYear) return book.publishedYear;
    if (book.year) return book.year;
    if (typeof DEFAULT_SHARED_BOOKS !== 'undefined' && Array.isArray(DEFAULT_SHARED_BOOKS)) {
      const match = DEFAULT_SHARED_BOOKS.find(
        (d) =>
          matchesBookKey(d, book.bookId || book.id) ||
          String(d.title || '').toLowerCase() === String(book.title || '').toLowerCase()
      );
      if (match && match.published) return match.published;
    }
    return 'N/A';
  }

  function syncBookNavArrowsVisibility() {
    const modal = document.getElementById('book-split-modal');
    if (!modal) return;
    const arrows = modal.querySelectorAll('.book-nav-arrow');
    const isShowingBookDetails = Boolean(modal.querySelector('.book-detail-title'));
    const hasMultipleInSection = getSectionNavigableBooks().length > 1;
    const shouldShow = isShowingBookDetails && hasMultipleInSection;
    arrows.forEach((btn) => btn.classList.toggle('hidden', !shouldShow));
  }

  function watchLeftPanelForSubViews() {
    if (bookModalLeftObserver) {
      bookModalLeftObserver.disconnect();
      bookModalLeftObserver = null;
    }
    const leftPanel = document.querySelector('#book-split-modal .book-split-left');
    if (!leftPanel) return;
    bookModalLeftObserver = new MutationObserver(() => {
      syncBookNavArrowsVisibility();
    });
    bookModalLeftObserver.observe(leftPanel, { childList: true, subtree: true });
  }

  window.navigateBookDisplay = function (step, event) {
    if (event) event.stopPropagation();
    if (!activeModalBook) return;
    const list = getSectionNavigableBooks();
    if (list.length <= 1) return;
    const currentKey = String(activeModalBook.bookId || activeModalBook.id);
    const currentIdx = list.findIndex((b) => matchesBookKey(b, currentKey));
    const safeIdx = currentIdx === -1 ? 0 : currentIdx;
    const nextIdx = (safeIdx + step + list.length) % list.length;
    activeModalBook = list[nextIdx];
    selectedTierIndex = 0;
    selectedReviewRating = 0;
    editingReviewId = null;
    activeChapterReaderIndex = null;
    stageViewMode = '3d';
    window.renderBookModalContent();
  };

  if (!window.__harayaBookDisplayKeysBound) {
    window.__harayaBookDisplayKeysBound = true;
    document.addEventListener('keydown', (e) => {
      const modal = document.getElementById('book-split-modal');
      if (!modal || !modal.classList.contains('open')) return;
      const activeTag = document.activeElement ? document.activeElement.tagName.toLowerCase() : '';
      if (activeTag === 'input' || activeTag === 'textarea' || activeTag === 'select') return;
      if (e.key === 'Escape') {
        window.closeBookDisplay();
        return;
      }
      if (!modal.querySelector('.book-detail-title')) return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        window.navigateBookDisplay(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        window.navigateBookDisplay(-1);
      }
    });
  }

  /* ================= MODAL OPEN / CLOSE / RENDER ================= */
  window.openBookDisplay = function (bookKey, explicitSectionKeys) {
    window.ensureBookModalDOM();
    const catalog = typeof getCatalog === 'function' ? getCatalog() : [];
    const book = catalog.find((b) => matchesBookKey(b, bookKey));
    if (!book || book.available === false) return;
    if (typeof isAllowedForAge === 'function' && !isAllowedForAge(book)) return;

    if (Array.isArray(explicitSectionKeys) && explicitSectionKeys.length > 0) {
      activeSectionBookKeys = [...explicitSectionKeys];
    } else if (
      Array.isArray(pendingSectionBookKeys) &&
      pendingSectionBookKeys.length > 0 &&
      Date.now() - pendingSectionTimestamp < 400 &&
      pendingSectionBookKeys.some((k) => matchesBookKey(book, k))
    ) {
      activeSectionBookKeys = [...pendingSectionBookKeys];
    } else {
      activeSectionBookKeys = null;
    }
    pendingSectionBookKeys = null;

    activeModalBook = book;
    selectedTierIndex = 0;
    selectedReviewRating = 0;
    editingReviewId = null;
    activeChapterReaderIndex = null;
    stageViewMode = '3d';
    window.renderBookModalContent();
    const modal = document.getElementById('book-split-modal');
    requestAnimationFrame(() => {
      modal.classList.add('open');
    });
  };

  window.closeBookDisplay = function () {
    const modal = document.getElementById('book-split-modal');
    if (modal) modal.classList.remove('open');
    if (bookModalLeftObserver) {
      bookModalLeftObserver.disconnect();
      bookModalLeftObserver = null;
    }
    activeModalBook = null;
    activeSectionBookKeys = null;
    selectedReviewRating = 0;
    editingReviewId = null;
    activeChapterReaderIndex = null;
  };

  window.selectRentalTier = function (idx) {
    selectedTierIndex = idx;
    window.renderBookModalContent();
  };

  window.proceedToOrderSummary = function () {
    if (!activeModalBook) return;
    const tiers = window.getBookPricingTiers(activeModalBook);
    const chosenTier = tiers[selectedTierIndex] || tiers[0];
    if (typeof openOrderSummaryView === 'function') {
      openOrderSummaryView(activeModalBook, chosenTier, selectedTierIndex);
    }
  };

  window.renderBookModalContent = function () {
    const modal = document.getElementById('book-split-modal');
    if (!modal || !activeModalBook) return;

    const b = activeModalBook;
    const tiers = window.getBookPricingTiers(b);
    const chosenTier = tiers[selectedTierIndex] || tiers[0];
    const coverSrc = b.cover || FALLBACK_COVER;
    const genreText = b.genre || b.category || 'Uncategorized';
    const publishedText = resolveBookPublishedYear(b);
    const descText = b.desc || 'No description provided for this title.';
    const ageText = b.mature ? '18+ Mature Content (Adults Only)' : 'All Age (General Patronage)';
    const bookKey = String(b.bookId || b.id);

    const sectionBooks = getSectionNavigableBooks();
    const showArrows = sectionBooks.length > 1;
    const currentSectionIdx = sectionBooks.findIndex((sb) => matchesBookKey(sb, bookKey));
    const positionLabel =
      showArrows && currentSectionIdx > -1
        ? `Book <strong>${currentSectionIdx + 1}</strong> of <strong>${sectionBooks.length}</strong> in section`
        : 'Hover cover to tilt in 3D';

    const ratingStats = window.getBookRatingStats(b);

    const wishlistList =
      typeof userLib !== 'undefined' && Array.isArray(userLib.wishlist) ? userLib.wishlist : [];
    const isWishlisted = wishlistList.some((wId) => matchesBookKey(b, wId));

    const activeBooks =
      typeof getActiveRentedBooksForUser === 'function'
        ? getActiveRentedBooksForUser(getCatalog())
        : [];
    const isAlreadyRented =
      isBookActivelyRentedByCustomer(b) ||
      activeBooks.some((ab) => matchesBookKey(ab, bookKey));
    const rentBtnText = isAlreadyRented
      ? 'Open Chapters ↗'
      : `Rent • ${chosenTier.duration} — ₱${chosenTier.price.toFixed(2)}`;
    const primaryActionHandler = isAlreadyRented
      ? 'openBookChaptersOnlyView()'
      : 'proceedToOrderSummary()';

    const safeAuthorArg = String(b.author || '')
      .replace(/\\/g, '\\\\')
      .replace(/'/g, "\\'");

    modal.innerHTML = `
      <div class="book-split-backdrop" onclick="closeBookDisplay()"></div>
      <button type="button"
        class="book-nav-arrow prev ${showArrows ? '' : 'hidden'}"
        onclick="navigateBookDisplay(-1, event)"
        title="Previous Book in Section (Left Arrow)"
        aria-label="Previous Book">❮</button>
      <button type="button"
        class="book-nav-arrow next ${showArrows ? '' : 'hidden'}"
        onclick="navigateBookDisplay(1, event)"
        title="Next Book in Section (Right Arrow)"
        aria-label="Next Book">❯</button>
      <div class="book-split-dialog">
        <button type="button" class="book-split-close" onclick="closeBookDisplay()" title="Close">×</button>
        <div class="book-split-left">
          <div class="book-detail-scroll">
            <div class="book-detail-top-row">
              <span class="book-eyebrow-badge">
                <span class="book-eyebrow-dot"></span>
                ${escapeReviewHTML(genreText)}
              </span>
              <div class="book-detail-rating-group">
                <div class="book-general-rating-display" title="General Book Rating (${ratingStats.averageText} out of 5)">
                  <span class="general-rating-stars">${formatStarsString(ratingStats.average)}</span>
                  <span class="general-rating-value">${ratingStats.averageText}<span class="general-rating-max">/5</span></span>
                </div>
                <button type="button"
                  class="book-reviews-icon-btn"
                  onclick="openBookReviewsView()"
                  title="Open Comments & Ratings"
                  aria-label="Comments and Ratings">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
                  </svg>
                  <span class="book-reviews-icon-score">★ Rate</span>
                  <span class="book-reviews-icon-count">(${ratingStats.count})</span>
                </button>
              </div>
            </div>

            <h1 class="book-detail-title">${escapeReviewHTML(b.title)}</h1>
            <div class="book-author-row">
              <span>by</span>
              <span class="book-author-link" title="View Author Profile" onclick="if (typeof openReaderAuthorModal === 'function') openReaderAuthorModal('${escapeReviewAttr(safeAuthorArg)}')">
                ${escapeReviewHTML(b.author || 'Unknown Author')}
              </span>
            </div>

            <div class="book-detail-grid">
              <div class="book-detail-row">
                <span class="detail-label">Genre</span>
                <span class="detail-val">${escapeReviewHTML(genreText)}</span>
              </div>
              <div class="book-detail-row">
                <span class="detail-label">Published Year</span>
                <span class="detail-val">${escapeReviewHTML(publishedText)}</span>
              </div>
              <div class="book-detail-row">
                <span class="detail-label">Target Audience</span>
                <span class="detail-val ${b.mature ? 'age-mature' : 'age-safe'}">${ageText}</span>
              </div>
            </div>

            <div class="book-synopsis-card">
              <div class="book-synopsis-eyebrow">Synopsis</div>
              <p class="book-synopsis-text">${escapeReviewHTML(descText)}</p>
            </div>

            <div class="book-rental-section">
              <div class="book-rental-header">
                <span class="book-rental-title">Choose Rental Duration</span>
                <span class="book-rental-hint">${escapeReviewHTML(chosenTier.duration)} selected</span>
              </div>
              <div class="rental-tier-grid">
                ${tiers
                  .map((t, idx) => {
                    const daysNum = Math.max(1, Number(t.days) || 7);
                    const perDay = (Number(t.price) / daysNum).toFixed(2);
                    return `
                      <button type="button" class="rental-tier-btn ${idx === selectedTierIndex ? 'active' : ''}"
                        onclick="selectRentalTier(${idx})">
                        <span class="tier-check-dot">✓</span>
                        <span class="tier-days">${escapeReviewHTML(t.duration)}</span>
                        <span class="tier-price">₱${Number(t.price).toFixed(2)}</span>
                        <span class="tier-daily-rate">₱${perDay}/day</span>
                      </button>
                    `;
                  })
                  .join('')}
              </div>
            </div>

            <div class="book-pinned-footer">
              <div id="book-action-feedback" class="book-action-feedback"></div>
              <div class="book-action-row">
                <button type="button" class="form-btn rent-confirm-btn"
                  onclick="${primaryActionHandler}">
                  ${rentBtnText}
                </button>
                <button type="button" class="form-btn secondary wishlist-toggle-btn ${isWishlisted ? 'active' : ''}"
                  onclick="handleToggleWishlist()">
                  ${isWishlisted ? '♥ Saved in Wishlist' : '♡ Add to Wishlist'}
                </button>
              </div>
            </div>
          </div>
        </div>
        <div class="book-split-right">
          <div class="book-stage-ambient-bg" style="background-image: url('${escapeReviewAttr(coverSrc)}');"></div>
          <div class="book-stage-vignette"></div>
          <div class="book-stage-pedestal"></div>
          <div class="book-stage-showcase">
            <div id="book-3d-object"
              class="book-3d-object ${stageViewMode === 'flat' ? 'mode-flat' : stageViewMode === 'zoom' ? 'mode-zoom' : ''}"
              onmousemove="handleBook3DTilt(event)"
              onmouseleave="resetBook3DTilt()">
              <img src="${escapeReviewAttr(coverSrc)}" alt="${escapeReviewAttr(b.title)}" class="book-3d-cover-img"
                onerror="this.src='${FALLBACK_COVER}'">
              <div class="book-3d-spine-lighting"></div>
              <div class="book-3d-glare"></div>
            </div>
            <div class="book-stage-controls">
              <button type="button" class="stage-mode-btn ${stageViewMode === '3d' ? 'active' : ''}" data-mode="3d" onclick="setBookStageViewMode('3d')">3D Hardcover</button>
              <button type="button" class="stage-mode-btn ${stageViewMode === 'flat' ? 'active' : ''}" data-mode="flat" onclick="setBookStageViewMode('flat')">Front Cover</button>
              <button type="button" class="stage-mode-btn ${stageViewMode === 'zoom' ? 'active' : ''}" data-mode="zoom" onclick="setBookStageViewMode('zoom')">Zoom</button>
            </div>
            <div class="book-stage-caption-pill">
              <span>${positionLabel}</span>
            </div>
          </div>
        </div>
      </div>
    `;

    watchLeftPanelForSubViews();
    syncBookNavArrowsVisibility();
  };

  function saveUserLibraryState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(userLib));
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(userLib));
    } catch (e) {}
  }

  window.handleToggleWishlist = function () {
    if (!activeModalBook) return;
    const b = activeModalBook;
    const bookKey = b.bookId || b.id;
    if (!Array.isArray(userLib.wishlist)) userLib.wishlist = [];
    const existingIdx = userLib.wishlist.findIndex((wId) => matchesBookKey(b, wId));
    let msg = '';
    if (existingIdx > -1) {
      userLib.wishlist.splice(existingIdx, 1);
      msg = `Removed "${b.title}" from your Wishlist.`;
      if (typeof window.recordHarayaEssentialActivity === 'function') {
        window.recordHarayaEssentialActivity('Removed from Wishlist', b.title || String(bookKey));
      }
    } else {
      userLib.wishlist.push(bookKey);
      msg = `Added "${b.title}" to your Wishlist!`;
      if (typeof window.recordHarayaEssentialActivity === 'function') {
        window.recordHarayaEssentialActivity('Added to Wishlist', b.title || String(bookKey));
      }
    }
    saveUserLibraryState();

    const cid = String(
      sessionStorage.getItem('loggedInCustomerId') ||
      sessionStorage.getItem('loggedInUser') ||
      ''
    ).trim().toUpperCase();
    if (cid && window.HARAYA_API_BASE) {
      fetch(`${window.HARAYA_API_BASE}/api/wishlist/toggle`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customerId: cid, bookId: String(bookKey) })
      }).catch(() => {});
    }

    window.renderBookModalContent();
    const fb = document.getElementById('book-action-feedback');
    if (fb) {
      fb.style.color = 'var(--text-cream)';
      fb.innerText = msg;
    }
    if (typeof renderApp === 'function') renderApp();
  };
})();

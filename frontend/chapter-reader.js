// frontend/chapter-reader.js
// Opens rented books in a chapter/episode reader format showing the book title
// alongside each chapter or episode parsed from .txt book files.

(function () {
  function escapeReaderHTML(str) {
    const div = document.createElement('div');
    div.textContent = String(str === undefined || str === null ? '' : str);
    return div.innerHTML;
  }

  function stripLeadingChapterPrefix(rawStr, fallbackNum) {
    const cleaned = String(rawStr || '')
      .replace(/^(?:chapter|episode|part|kabanata)\s*(?:#\s*)?(?:\d+|[ivxlcdm]+)\s*[:.\-–—]?\s*/i, '')
      .trim();
    return cleaned || `Chapter ${fallbackNum}`;
  }

  function formatChapterTitleHeading(chapter, idx = 0) {
    const num =
      Number(
        chapter &&
          (chapter.number || chapter.chapterNumber || chapter.index)
      ) || idx + 1;
    const candidate = String(
      (chapter && (chapter.title || chapter.chapterTitle || chapter.name || chapter.label)) || ''
    ).trim();
    const cleanTitle = stripLeadingChapterPrefix(candidate, num);
    return `Chapter ${num}: ${cleanTitle}`;
  }

  function fallbackParseChaptersFromText(rawText, bookTitle = 'Book') {
    const normalized = String(rawText || '')
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')
      .trim();
    if (!normalized) return [];

    const headingRegex = /^(?:chapter|episode|part|kabanata)\s*(?:#\s*)?(?:\d+|[ivxlcdm]+)\b[^\n]*/gim;
    const matches = [];
    let match;
    while ((match = headingRegex.exec(normalized)) !== null) {
      matches.push({
        rawHeading: String(match[0] || '').trim(),
        index: match.index,
        endOfHeading: headingRegex.lastIndex
      });
    }

    if (matches.length === 0) {
      const num = 1;
      const titleOnly = stripLeadingChapterPrefix(bookTitle, num);
      return [
        {
          index: num,
          number: num,
          title: titleOnly,
          label: `Chapter ${num}: ${titleOnly}`,
          body: normalized
        }
      ];
    }

    return matches.map((m, idx) => {
      const num = idx + 1;
      const nextStart = idx + 1 < matches.length ? matches[idx + 1].index : normalized.length;
      const body = normalized.slice(m.endOfHeading, nextStart).trim();
      const titleOnly = stripLeadingChapterPrefix(m.rawHeading, num);
      return {
        index: num,
        number: num,
        title: titleOnly,
        label: `Chapter ${num}: ${titleOnly}`,
        body
      };
    });
  }

  function normalizeResolvedChapters(rawChapters, bookTitle = 'Book') {
    const list = Array.isArray(rawChapters) ? rawChapters : [];
    return list.map((ch, idx) => {
      const num =
        Number(ch && (ch.number || ch.chapterNumber || ch.index)) || idx + 1;
      const heading = formatChapterTitleHeading(ch, idx);
      const titleOnly = stripLeadingChapterPrefix(
        (ch && (ch.title || ch.chapterTitle || ch.name || ch.label)) || heading,
        num
      );
      const body = String(
        (ch && (ch.body || ch.content || ch.text)) || ''
      );
      return {
        ...ch,
        index: num,
        number: num,
        title: titleOnly,
        label: heading,
        body
      };
    });
  }

  function resolveBookChapters(book) {
    if (!book) return [];
    if (Array.isArray(book.chapters) && book.chapters.length > 0) {
      return normalizeResolvedChapters(book.chapters, book.title);
    }
    const rawTxt = book.manuscriptText || book.txtContent || book.fullText || '';
    if (rawTxt) {
      if (typeof window.parseHarayaTxtChapters === 'function') {
        const parsed = window.parseHarayaTxtChapters(rawTxt, book.title);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return normalizeResolvedChapters(parsed, book.title);
        }
      }
      const fallbackParsed = fallbackParseChaptersFromText(rawTxt, book.title);
      if (fallbackParsed.length > 0) return fallbackParsed;
    }
    // Check matching submission record if book came from customer upload
    try {
      const subs = typeof window.getBookSubmissions === 'function' ? window.getBookSubmissions() : [];
      const match = subs.find(
        (s) =>
          s &&
          ((book.submissionId && s.submissionId === book.submissionId) ||
            (book.publishedBookId && s.publishedBookId === book.bookId) ||
            (s.title && book.title && s.title.toLowerCase() === String(book.title).toLowerCase()))
      );
      if (match) {
        if (Array.isArray(match.chapters) && match.chapters.length > 0) {
          return normalizeResolvedChapters(match.chapters, book.title);
        }
        const subTxt = match.manuscriptText || match.txtContent || match.fullText || '';
        if (subTxt) {
          if (typeof window.parseHarayaTxtChapters === 'function') {
            const parsedSub = window.parseHarayaTxtChapters(subTxt, book.title);
            if (Array.isArray(parsedSub) && parsedSub.length > 0) {
              return normalizeResolvedChapters(parsedSub, book.title);
            }
          }
          return fallbackParseChaptersFromText(subTxt, book.title);
        }
      }
    } catch (e) {}

    const defaultTitle = stripLeadingChapterPrefix(book.title || 'Chapter 1', 1);
    return [
      {
        index: 1,
        number: 1,
        title: defaultTitle,
        label: `Chapter 1: ${defaultTitle}`,
        body: book.desc || book.description || 'No .txt chapter content was attached to this book.'
      }
    ];
  }

  function ensureChapterReaderModal() {
    let modal = document.getElementById('haraya-chapter-reader-modal');
    if (modal) return modal;

    modal = document.createElement('div');
    modal.id = 'haraya-chapter-reader-modal';
    modal.style.cssText = `
      position: fixed;
      inset: 0;
      z-index: 2600;
      display: none;
      align-items: center;
      justify-content: center;
      padding: 20px;
      background: rgba(6, 4, 3, 0.88);
      backdrop-filter: blur(6px);
    `;
    modal.onclick = () => window.closeRentedChapterReader();
    document.body.appendChild(modal);
    return modal;
  }

  let activeReaderBook = null;
  let activeReaderChapters = [];
  let activeChapterIdx = 0;

  function paintChapterReader() {
    const modal = ensureChapterReaderModal();
    if (!activeReaderBook || !activeReaderChapters.length) return;

    const chapter = activeReaderChapters[activeChapterIdx] || activeReaderChapters[0];
    const chapterHeading = formatChapterTitleHeading(chapter, activeChapterIdx);
    const prefs = typeof window.getUserSettingsPrefs === 'function' ? window.getUserSettingsPrefs() : {};
    const fontFamily = prefs.readerFont || 'Montserrat, sans-serif';
    const fontSize = prefs.readerSize || '16px';
    const lineHeight = prefs.readerLineHeight || '1.65';
    const maxWidth = prefs.readerWidth || '720px';

    modal.innerHTML = `
      <div onclick="event.stopPropagation()" style="
        width: 100%;
        max-width: 960px;
        max-height: 90vh;
        display: flex;
        flex-direction: column;
        background: rgba(24, 17, 13, 0.96);
        border: 1.5px solid var(--border-brown, #8c6239);
        border-radius: 12px;
        overflow: hidden;
        box-shadow: 0 24px 60px rgba(0, 0, 0, 0.92);
        color: var(--text-cream, #f5f2eb);
      ">
        <div style="
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          padding: 16px 22px;
          border-bottom: 1px solid rgba(168, 118, 69, 0.45);
          background: rgba(16, 11, 8, 0.94);
          flex-wrap: wrap;
        ">
          <div>
            <div style="font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.7px; color: #d4b898; font-weight: 700;">
              ${escapeReaderHTML(chapterHeading)}
            </div>
            <h3 style="margin: 2px 0 0; font-size: 1.15rem; color: var(--accent-primary, #f5f2eb);">
              ${escapeReaderHTML(activeReaderBook.title)} — ${escapeReaderHTML(chapterHeading)}
            </h3>
          </div>
          <button type="button" onclick="closeRentedChapterReader()" aria-label="Close Reader" style="
            background: rgba(38, 28, 21, 0.95);
            border: 1px solid var(--border-brown, #8c6239);
            color: var(--text-cream, #f5f2eb);
            width: 34px;
            height: 34px;
            border-radius: 6px;
            font-size: 1.25rem;
            cursor: pointer;
          ">×</button>
        </div>

        <div style="
          display: flex;
          gap: 8px;
          padding: 10px 22px;
          overflow-x: auto;
          border-bottom: 1px solid rgba(168, 118, 69, 0.28);
          background: rgba(20, 14, 10, 0.88);
        ">
          ${activeReaderChapters
            .map((ch, idx) => {
              const selected = idx === activeChapterIdx;
              const tabLabel = formatChapterTitleHeading(ch, idx);
              return `
                <button type="button" onclick="selectRentedChapter(${idx})" style="
                  padding: 6px 12px;
                  border-radius: 6px;
                  border: 1px solid ${selected ? 'var(--accent-primary, #f5f2eb)' : 'rgba(168, 118, 69, 0.5)'};
                  background: ${selected ? 'var(--btn-brown, #5c4033)' : 'rgba(28, 20, 15, 0.85)'};
                  color: var(--text-cream, #f5f2eb);
                  font-family: 'Montserrat', sans-serif;
                  font-size: 0.76rem;
                  font-weight: 700;
                  white-space: nowrap;
                  cursor: pointer;
                ">${escapeReaderHTML(tabLabel)}</button>
              `;
            })
            .join('')}
        </div>

        <div style="
          flex: 1;
          overflow-y: auto;
          padding: 24px 28px;
        ">
          <div style="
            margin: 0 auto;
            max-width: ${maxWidth};
            font-family: ${fontFamily};
            font-size: ${fontSize};
            line-height: ${lineHeight};
            white-space: pre-wrap;
            color: var(--text-cream, #f5f2eb);
          ">${escapeReaderHTML(chapter.body || '')}</div>
        </div>

        <div style="
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 12px 22px;
          border-top: 1px solid rgba(168, 118, 69, 0.4);
          background: rgba(16, 11, 8, 0.94);
        ">
          <button type="button" class="form-btn secondary" style="width: auto; margin-top: 0; padding: 8px 16px;"
            ${activeChapterIdx === 0 ? 'disabled' : ''} onclick="selectRentedChapter(${activeChapterIdx - 1})">
            ← Previous
          </button>
          <span style="font-size: 0.78rem; color: #d4b898;">
            ${escapeReaderHTML(activeReaderBook.title)} • ${activeChapterIdx + 1} of ${activeReaderChapters.length}
          </span>
          <button type="button" class="form-btn" style="width: auto; margin-top: 0; padding: 8px 16px;"
            ${activeChapterIdx >= activeReaderChapters.length - 1 ? 'disabled' : ''} onclick="selectRentedChapter(${activeChapterIdx + 1})">
            Next →
          </button>
        </div>
      </div>
    `;
  }

  window.formatChapterHeading = formatChapterTitleHeading;

  window.renderFormattedChapterRowsHTML = function (bookKey, chapters) {
    const list = normalizeResolvedChapters(chapters, '');
    return list
      .map((ch, idx) => {
        const heading = formatChapterTitleHeading(ch, idx);
        const safeBookKey = escapeReaderHTML(String(bookKey || '')).replace(/'/g, "\\'");
        return `
          <div style="display:flex; align-items:center; justify-content:space-between; gap:12px; padding:12px 16px; border:1px solid var(--border-brown, #6e4f32); border-radius:8px; background:rgba(24, 18, 14, 0.85); margin-bottom:8px;">
            <span style="font-weight:700; color:var(--text-cream, #f5f2eb);">${escapeReaderHTML(heading)}</span>
            <button type="button" onclick="openRentedBookChapterAtIndex('${safeBookKey}', ${idx})" style="background:transparent; border:none; color:var(--text-cream, #f5f2eb); font-weight:700; cursor:pointer; letter-spacing:0.6px; white-space:nowrap;">OPEN ›</button>
          </div>
        `;
      })
      .join('');
  };

  window.openRentedBookChapterAtIndex = function (bookKey, chapterIndex = 0) {
    window.openRentedBookChapterReader(bookKey);
    if (typeof chapterIndex === 'number' && chapterIndex >= 0 && chapterIndex < activeReaderChapters.length) {
      activeChapterIdx = chapterIndex;
      paintChapterReader();
    }
  };

  window.openRentedBookChapterReader = function (bookKey) {
    const catalog = typeof getCatalog === 'function' ? getCatalog() : [];
    const book = catalog.find(
      (b) =>
        String(b.bookId || '').toUpperCase() === String(bookKey || '').toUpperCase() ||
        String(b.id || '').toUpperCase() === String(bookKey || '').toUpperCase()
    );
    if (!book) return;
    activeReaderBook = book;
    activeReaderChapters = resolveBookChapters(book);
    activeChapterIdx = 0;
    paintChapterReader();
    ensureChapterReaderModal().style.display = 'flex';
  };

  window.selectRentedChapter = function (idx) {
    if (idx < 0 || idx >= activeReaderChapters.length) return;
    activeChapterIdx = idx;
    paintChapterReader();
  };

  window.closeRentedChapterReader = function () {
    const modal = document.getElementById('haraya-chapter-reader-modal');
    if (modal) modal.style.display = 'none';
  };
})();

// frontend/profile.js
// Handles Top-Right Profile Dropdown, Full Profile Portal, Pop-Out Avatar & Photo Picker,
// Guardian's Information Display, and Guardian PIN Controls

const PROFILE_AVATAR_DIRS = [
  '../shared/avatars/',
  '../shared/avatars.jpg/',
  '../shared/avatars.png/'
];

const PROFILE_PRESET_AVATARS = [
  { id: 'av1', label: 'Avatar 1', file: 'avatar-1.jpg', dirIdx: 0, src: '../shared/avatars/avatar-1.jpg' },
  { id: 'av2', label: 'Avatar 2', file: 'avatar-2.jpg', dirIdx: 0, src: '../shared/avatars/avatar-2.jpg' },
  { id: 'av3', label: 'Avatar 3', file: 'avatar-3.jpg', dirIdx: 0, src: '../shared/avatars/avatar-3.jpg' },
  { id: 'av4', label: 'Avatar 4', file: 'avatar-4.jpg', dirIdx: 0, src: '../shared/avatars/avatar-4.jpg' },
  { id: 'av5', label: 'Avatar 5', file: 'avatar-5.jpg', dirIdx: 0, src: '../shared/avatars/avatar-5.jpg' },
  { id: 'av6', label: 'Avatar 6', file: 'avatar-6.jpg', dirIdx: 0, src: '../shared/avatars/avatar-6.jpg' },
  { id: 'av7', label: 'Avatar 7', file: 'avatar-7.jpg', dirIdx: 0, src: '../shared/avatars/avatar-7.jpg' },
  { id: 'av8', label: 'Avatar 8', file: 'avatar-8.jpg', dirIdx: 0, src: '../shared/avatars/avatar-8.jpg' },
  { id: 'av9', label: 'Avatar 9', file: 'avatar-9.jpg', dirIdx: 0, src: '../shared/avatars/avatar-9.jpg' },
  { id: 'av10', label: 'Avatar 10', file: 'avatar-10.jpg', dirIdx: 0, src: '../shared/avatars/avatar-10.jpg' },
  { id: 'av11', label: 'Avatar 11', file: 'avatar-11.jpg', dirIdx: 0, src: '../shared/avatars/avatar-11.jpg' },
  { id: 'av12', label: 'Avatar 12', file: 'avatar-12.jpg', dirIdx: 0, src: '../shared/avatars/avatar-12.jpg' }
];

(function injectProfileDropdownStyles() {
  if (document.getElementById('haraya-profile-centered-styles')) return;
  const style = document.createElement('style');
  style.id = 'haraya-profile-centered-styles';
  style.textContent = `
    .profile-mini-top.centered-profile-top {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      gap: 6px;
      padding: 18px 16px 14px;
      border-bottom: 1px solid var(--border-brown);
    }
    .profile-mini-top.centered-profile-top .profile-avatar-circle {
      width: 64px;
      height: 64px;
      margin-bottom: 4px;
    }
    .profile-mini-top.centered-profile-top .profile-mini-meta {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 3px;
    }
    .profile-mini-top.centered-profile-top .profile-mini-name {
      font-size: 1rem;
      font-weight: 700;
      color: var(--text-cream);
    }
    .profile-mini-top.centered-profile-top .profile-mini-user {
      font-size: 0.8rem;
      color: var(--text-muted);
      font-family: monospace;
    }
    .profile-mini-top.centered-profile-top .profile-mini-id {
      font-size: 0.76rem;
      color: var(--accent-primary);
      font-family: monospace;
      margin-top: 4px;
      padding: 3px 10px;
      border: 1px solid var(--border-brown);
      border-radius: 4px;
      background: rgba(25, 20, 16, 0.9);
    }
    .profile-guardian-section {
      margin-top: 20px;
      padding-top: 4px;
    }
    .profile-section-heading {
      font-size: 1.02rem;
      color: var(--accent-primary);
      border-bottom: 1px solid var(--border-brown);
      padding-bottom: 8px;
      margin-bottom: 14px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    .profile-section-pill {
      font-size: 0.7rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      padding: 3px 9px;
      border-radius: 4px;
      background: rgba(92, 64, 51, 0.45);
      border: 1px solid var(--border-brown);
      color: var(--text-cream);
    }

    /* Clickable Profile Avatar Circle with Bottom-Right Plus Badge */
    .profile-avatar-trigger {
      position: relative;
      width: 112px;
      height: 112px;
      margin: 0 auto;
      padding: 0;
      border: none;
      background: transparent;
      border-radius: 50%;
      cursor: pointer;
      display: block;
      transition: transform 0.2s ease;
    }
    .profile-avatar-trigger:hover {
      transform: scale(1.04);
    }
    .profile-avatar-trigger .profile-avatar-large {
      width: 100%;
      height: 100%;
      transition: box-shadow 0.2s ease, border-color 0.2s ease;
    }
    .profile-avatar-trigger:hover .profile-avatar-large {
      box-shadow: 0 0 18px var(--accent-glow);
    }
    .profile-avatar-edge-plus {
      position: absolute;
      right: 2px;
      bottom: 2px;
      width: 30px;
      height: 30px;
      border-radius: 50%;
      background: #14100d;
      border: 2px solid var(--border-brown);
      color: var(--text-cream);
      font-size: 1.25rem;
      font-weight: 500;
      line-height: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 3px 10px rgba(0, 0, 0, 0.85);
      transition: all 0.2s ease;
    }
    .profile-avatar-trigger:hover .profile-avatar-edge-plus {
      border-color: var(--accent-primary);
      background: var(--btn-brown);
      transform: scale(1.08);
    }

    /* Pop-Out Avatar & Device Upload Modal */
    .profile-avatar-modal-overlay {
      position: fixed;
      inset: 0;
      background: rgba(5, 4, 4, 0.85);
      backdrop-filter: blur(4px);
      display: none;
      align-items: center;
      justify-content: center;
      padding: 20px;
      z-index: 2600;
    }
    .profile-avatar-modal-overlay.open {
      display: flex;
    }
    .profile-avatar-modal-card {
      background: #14100d;
      border: 1.5px solid var(--border-brown);
      border-radius: 12px;
      max-width: 470px;
      width: 100%;
      padding: 20px 22px 22px;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.94);
      color: var(--text-cream);
    }
    .profile-avatar-popout-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 6px;
    }
    .profile-avatar-popout-header h3 {
      font-size: 1.1rem;
      color: var(--accent-primary);
      margin: 0;
    }
    .profile-avatar-popout-close {
      width: 30px;
      height: 30px;
      border-radius: 6px;
      background: rgba(38, 29, 23, 0.95);
      border: 1px solid var(--border-brown);
      color: var(--text-cream);
      font-size: 1.2rem;
      line-height: 1;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      transition: all 0.2s ease;
    }
    .profile-avatar-popout-close:hover {
      background: var(--btn-brown);
      border-color: var(--accent-primary);
    }
    .profile-avatar-popout-sub {
      font-size: 0.8rem;
      color: var(--text-muted);
      margin-bottom: 16px;
      line-height: 1.45;
    }
    .profile-avatar-popout-grid {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 12px;
    }
    .profile-avatar-thumb-btn {
      padding: 0;
      background: #17120e;
      border: 2px solid rgba(140, 98, 57, 0.55);
      border-radius: 50%;
      width: 68px;
      height: 68px;
      overflow: hidden;
      cursor: pointer;
      flex-shrink: 0;
      transition: transform 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease;
      animation: profileAvatarPopIn 0.22s cubic-bezier(0.22, 1, 0.36, 1) both;
    }
    .profile-avatar-thumb-btn:hover {
      transform: scale(1.09);
      border-color: var(--accent-primary);
    }
    .profile-avatar-thumb-btn.selected {
      border-color: var(--accent-primary);
      box-shadow: 0 0 0 2px rgba(245, 242, 235, 0.3), 0 0 14px var(--accent-glow);
      transform: scale(1.07);
    }
    .profile-avatar-thumb-btn img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
    .profile-avatar-upload-circle-btn {
      width: 68px;
      height: 68px;
      border-radius: 50%;
      border: 2px dashed var(--border-brown);
      background: rgba(30, 23, 18, 0.9);
      color: var(--text-cream);
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      transition: transform 0.18s ease, border-color 0.18s ease, background 0.18s ease, box-shadow 0.18s ease;
      animation: profileAvatarPopIn 0.22s cubic-bezier(0.22, 1, 0.36, 1) both;
    }
    .profile-avatar-upload-circle-btn:hover {
      transform: scale(1.09);
      border-color: var(--accent-primary);
      background: var(--btn-brown);
      box-shadow: 0 0 12px var(--accent-glow);
    }
    .profile-avatar-upload-circle-btn .upload-plus-glyph {
      font-size: 1.75rem;
      line-height: 1;
      font-weight: 400;
    }
    @keyframes profileAvatarPopIn {
      from {
        opacity: 0;
        transform: scale(0.72);
      }
      to {
        opacity: 1;
        transform: scale(1);
      }
    }
  `;
  document.head.appendChild(style);
})();

function escapeProfileHTML(str) {
  const div = document.createElement('div');
  div.textContent = String(str === undefined || str === null ? '' : str);
  return div.innerHTML;
}

function escapeProfileAttr(str) {
  const AMP = String.fromCharCode(38);
  return String(str === undefined || str === null ? '' : str)
    .replace(/&/g, AMP + 'amp;')
    .replace(/"/g, AMP + 'quot;')
    .replace(/</g, AMP + 'lt;')
    .replace(/>/g, AMP + 'gt;');
}

function formatProfileSignupDateTime(rawVal) {
  if (!rawVal) return 'N/A';
  const dt = new Date(rawVal);
  if (isNaN(dt.getTime())) return String(rawVal);
  return dt.toLocaleString('en-PH', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true
  });
}

function getProfileAccountTypeLabel(accountChoice, ageGroup, idType, ageVal) {
  const choice = String(accountChoice || '').toUpperCase();
  const idStr = String(idType || '').toLowerCase();
  const ageNum = parseInt(ageVal || '18', 10);

  if (choice === 'MINOR_GUARDIAN' || idStr.includes('guardian')) {
    return "MINOR + Guardian's Credentials";
  }
  if (
    choice === 'MINOR_OWN' ||
    choice === 'MINOR' ||
    String(ageGroup || '').toUpperCase() === 'MINOR' ||
    (!isNaN(ageNum) && ageNum < 18)
  ) {
    return 'MINOR';
  }
  return 'ADULT';
}

function extractProfileGuardianInfo(found) {
  if (!found) return null;
  const gObj = found.guardian && typeof found.guardian === 'object' ? found.guardian : {};

  let firstName = String(gObj.firstName || found.guardianFirstName || '').trim();
  let lastName = String(gObj.lastName || found.guardianLastName || '').trim();
  let fullName = String(gObj.fullName || found.guardianFullName || '').trim();

  if (!fullName && (firstName || lastName)) {
    fullName = `${firstName} ${lastName}`.trim();
  }
  if ((!firstName || !lastName) && fullName) {
    const parts = fullName.split(/\s+/);
    if (!firstName) firstName = parts[0] || '';
    if (!lastName) lastName = parts.slice(1).join(' ') || '';
  }

  const gender = String(gObj.gender || found.guardianGender || '').trim();
  const dob = String(gObj.dob || found.guardianDob || found.guardianDOB || '').trim();
  const age = String(gObj.age || found.guardianAge || '').trim();
  let idType = String(gObj.idType || found.guardianIdType || '').trim();

  if (!idType && found.idType && String(found.idType).toLowerCase().includes('guardian')) {
    idType = String(found.idType).replace(/^guardian'?s\s+/i, '').trim() || String(found.idType);
  }

  const hasAny = Boolean(firstName || lastName || fullName || gender || dob || age || idType);
  if (!hasAny) return null;

  return {
    firstName: firstName || 'N/A',
    lastName: lastName || 'N/A',
    fullName: fullName || 'N/A',
    gender: gender || 'Not Specified',
    dob: dob || 'Verified via ID',
    age: age ? (age.toLowerCase().includes('year') ? age : `${age} years old`) : '18+',
    idType: idType || 'Valid ID'
  };
}

function getCurrentUserRecord() {
  const username = (sessionStorage.getItem('loggedInUser') || '').trim();
  const normUser = username.replace(/^@/, '').replace(/_/g, ' ').toLowerCase();

  const storeUsers = typeof getRegisteredUsers === 'function' ? getRegisteredUsers() : [];
  let localUsers = [];
  let backupProfiles = [];

  try {
    localUsers = JSON.parse(localStorage.getItem('haraya_registered_users') || '[]');
  } catch (e) {}
  try {
    backupProfiles = JSON.parse(localStorage.getItem('haraya_user_profiles') || '[]');
  } catch (e) {}

  const allUsers = [...storeUsers, ...localUsers, ...backupProfiles];
  const matches = allUsers.filter((u) => {
    if (!u || !u.username) return false;
    const uClean = String(u.username).replace(/^@/, '').replace(/_/g, ' ').trim().toLowerCase();
    return (
      uClean === normUser ||
      String(u.username).replace(/^@/, '').trim().toLowerCase() === username.replace(/^@/, '').toLowerCase()
    );
  });

  // Merge all matched sources while keeping the earliest true sign-up timestamp & guardian info
  const found = matches.reduce((acc, item) => {
    if (!acc) return { ...item };

    const existingRaw = acc.signupDate || acc.createdAt;
    const incomingRaw = item.signupDate || item.createdAt;
    const existingMs = existingRaw ? new Date(existingRaw).getTime() : NaN;
    const incomingMs = incomingRaw ? new Date(incomingRaw).getTime() : NaN;

    let bestDate = existingRaw || incomingRaw;
    if (!isNaN(existingMs) && !isNaN(incomingMs)) {
      bestDate = new Date(Math.min(existingMs, incomingMs)).toISOString();
    }

    const cleanItem = Object.fromEntries(
      Object.entries(item).filter(([, val]) => val !== undefined && val !== '' && val !== null)
    );

    const mergedGuardian =
      (acc.guardian || item.guardian)
        ? { ...(acc.guardian || {}), ...(item.guardian || {}) }
        : undefined;

    return {
      ...acc,
      ...cleanItem,
      ...(mergedGuardian ? { guardian: mergedGuardian } : {}),
      signupDate: bestDate,
      createdAt: bestDate
    };
  }, null);

  const verifiedAge = sessionStorage.getItem('verifiedAge') || (found && found.age) || '18';
  const ageGroup =
    sessionStorage.getItem('ageGroup') ||
    (found && found.ageGroup) ||
    (Number(verifiedAge) < 18 ? 'MINOR' : 'ADULT');
  const accountChoice =
    sessionStorage.getItem('accountChoice') ||
    (found && found.accountChoice) ||
    (ageGroup === 'MINOR' ? 'MINOR_OWN' : 'ADULT');

  const firstName =
    (found && found.firstName) ||
    sessionStorage.getItem('loggedInFirstName') ||
    sessionStorage.getItem('temp_firstname') ||
    '';
  const lastName =
    (found && found.lastName) ||
    sessionStorage.getItem('loggedInLastName') ||
    sessionStorage.getItem('temp_lastname') ||
    '';

  const idType =
    (found && found.idType) ||
    sessionStorage.getItem('loggedInIdType') ||
    (accountChoice === 'MINOR_GUARDIAN' ? "Minor + Guardian's Credentials" : 'Valid ID');

  const rawSignupDate =
    (found && (found.signupDate || found.createdAt)) ||
    sessionStorage.getItem('loggedInSignupDate') ||
    '';

  const cleanUsername = (username || (found && found.username) || 'Reader').replace(/^@/, '');

  // Keep profile photo empty ("") at sign-up unless the user explicitly picked/uploaded one
  const explicitAvatar =
    localStorage.getItem(`haraya_avatar_${username}`) ||
    localStorage.getItem(`haraya_avatar_${cleanUsername}`) ||
    localStorage.getItem(`haraya_avatar_@${cleanUsername}`) ||
    '';
  const hasExplicitPhoto =
    Boolean(explicitAvatar) ||
    Boolean(found && found.hasCustomPhoto) ||
    Boolean(found && found.photo && String(found.photo).trim());
  const photo = hasExplicitPhoto
    ? (explicitAvatar || (found && found.photo) || '')
    : '';

  return {
    customerId:
      (found && (found.customerId || found.userId)) ||
      sessionStorage.getItem('loggedInCustomerId') ||
      'CUST-100001',
    username: cleanUsername,
    firstName: firstName || 'Verified',
    lastName: lastName || 'Customer',
    fullName: `${firstName || 'Verified'} ${lastName || 'Customer'}`.trim(),
    gender: (found && found.gender) || sessionStorage.getItem('loggedInGender') || 'Not Specified',
    dob: (found && found.dob) || sessionStorage.getItem('loggedInDOB') || 'Verified via ID',
    age: verifiedAge,
    ageGroup: ageGroup,
    accountChoice: accountChoice,
    accountTypeLabel: getProfileAccountTypeLabel(accountChoice, ageGroup, idType, verifiedAge),
    idType: idType,
    guardian: extractProfileGuardianInfo(found),
    guardianPin: (found && found.guardianPin) || '',
    signupDate: rawSignupDate,
    signupReadable: formatProfileSignupDateTime(rawSignupDate),
    photo: photo
  };
}

function getDefaultAvatarSVG() {
  return `
    <svg width="36" height="36" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
      <circle cx="12" cy="7" r="4"></circle>
    </svg>
  `;
}

// ================= POP-OUT AVATAR PICKER FOR MY PROFILE =================
function tryProfilePresetFallback(av, imgEl) {
  if (!av || !imgEl) return;
  const currentIdx = parseInt(imgEl.dataset.dirIdx || String(av.dirIdx || 0), 10);
  const nextIdx = currentIdx + 1;
  if (nextIdx >= PROFILE_AVATAR_DIRS.length) {
    imgEl.onerror = null;
    return;
  }
  imgEl.dataset.dirIdx = String(nextIdx);
  const nextSrc = PROFILE_AVATAR_DIRS[nextIdx] + av.file;
  if (nextIdx > av.dirIdx) {
    av.dirIdx = nextIdx;
    av.src = nextSrc;
  }
  imgEl.src = nextSrc;
}

window.handleDisplayedAvatarError = function (imgEl) {
  if (!imgEl) return;
  const currentSrc = imgEl.getAttribute('src') || '';
  const match = currentSrc.match(/avatar-\d+\.jpg$/i);
  if (!match) {
    imgEl.onerror = null;
    return;
  }
  const file = match[0];
  const idx = parseInt(imgEl.dataset.fallbackIdx || '0', 10);
  if (idx >= PROFILE_AVATAR_DIRS.length) {
    imgEl.onerror = null;
    return;
  }
  imgEl.dataset.fallbackIdx = String(idx + 1);
  const candidate = PROFILE_AVATAR_DIRS[idx] + file;
  if (candidate === currentSrc && idx + 1 < PROFILE_AVATAR_DIRS.length) {
    imgEl.dataset.fallbackIdx = String(idx + 2);
    imgEl.src = PROFILE_AVATAR_DIRS[idx + 1] + file;
  } else {
    imgEl.src = candidate;
  }
};

function ensureProfileAvatarModalDOM() {
  if (document.getElementById('profile-avatar-picker-modal')) return;
  const modal = document.createElement('div');
  modal.id = 'profile-avatar-picker-modal';
  modal.className = 'profile-avatar-modal-overlay';
  modal.addEventListener('click', window.closeProfileAvatarPickerModal);
  modal.innerHTML = `
    <div class="profile-avatar-modal-card" onclick="event.stopPropagation()">
      <div class="profile-avatar-popout-header">
        <h3>Choose Profile Picture</h3>
        <button type="button" class="profile-avatar-popout-close" onclick="closeProfileAvatarPickerModal()" title="Close" aria-label="Close">×</button>
      </div>
      <div class="profile-avatar-popout-sub">
        Select an anonymous avatar below or tap the <strong>+</strong> circle to upload a photo from your device.
      </div>
      <div class="profile-avatar-popout-grid" id="profile-avatar-popout-grid"></div>
      <input type="file" id="profile-photo-modal-input" accept="image/*" style="display: none;" onchange="handleProfilePhotoUpload(event)">
    </div>
  `;
  document.body.appendChild(modal);
}

window.openProfileAvatarPickerModal = function () {
  ensureProfileAvatarModalDOM();
  const user = getCurrentUserRecord();
  const currentPhoto = String(user.photo || '');
  const grid = document.getElementById('profile-avatar-popout-grid');
  if (!grid) return;
  grid.innerHTML = '';

  PROFILE_PRESET_AVATARS.forEach((av, idx) => {
    const isSelected = currentPhoto.endsWith('/' + av.file) || currentPhoto === av.src;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'profile-avatar-thumb-btn' + (isSelected ? ' selected' : '');
    btn.style.animationDelay = (idx * 18) + 'ms';
    btn.title = av.label;
    btn.setAttribute('aria-label', av.label);

    const img = document.createElement('img');
    img.src = av.src;
    img.alt = av.label;
    img.dataset.dirIdx = String(av.dirIdx);
    img.onerror = function () {
      tryProfilePresetFallback(av, img);
    };

    btn.appendChild(img);
    btn.addEventListener('click', () => {
      saveSelectedProfilePhoto(av.src);
    });
    grid.appendChild(btn);
  });

  // Circle with + sign inside for choosing a photo from the device
  const uploadBtn = document.createElement('button');
  uploadBtn.type = 'button';
  uploadBtn.className = 'profile-avatar-upload-circle-btn';
  uploadBtn.style.animationDelay = (PROFILE_PRESET_AVATARS.length * 18) + 'ms';
  uploadBtn.title = 'Upload photo from your device';
  uploadBtn.setAttribute('aria-label', 'Upload photo from your device');
  uploadBtn.innerHTML = '<span class="upload-plus-glyph">+</span>';
  uploadBtn.addEventListener('click', () => {
    const inp = document.getElementById('profile-photo-modal-input');
    if (inp) {
      inp.value = '';
      inp.click();
    }
  });
  grid.appendChild(uploadBtn);

  const modal = document.getElementById('profile-avatar-picker-modal');
  if (modal) modal.classList.add('open');
};

window.closeProfileAvatarPickerModal = function () {
  const modal = document.getElementById('profile-avatar-picker-modal');
  if (modal) modal.classList.remove('open');
};

async function saveSelectedProfilePhoto(photoSrc) {
  if (!photoSrc) return;
  const username = (sessionStorage.getItem('loggedInUser') || '').trim();
  const cleanUsername = username.replace(/^@/, '');
  const normUser = cleanUsername.replace(/_/g, ' ').toLowerCase();

  try {
    localStorage.setItem(`haraya_avatar_${username}`, photoSrc);
    localStorage.setItem(`haraya_avatar_${cleanUsername}`, photoSrc);
    localStorage.setItem(`haraya_avatar_@${cleanUsername}`, photoSrc);
  } catch (e) {}

  ['haraya_registered_users', 'haraya_user_profiles'].forEach((key) => {
    try {
      const list = JSON.parse(localStorage.getItem(key) || '[]');
      if (!Array.isArray(list)) return;
      let changed = false;
      list.forEach((u) => {
        if (!u || !u.username) return;
        const uClean = String(u.username).replace(/^@/, '').replace(/_/g, ' ').trim().toLowerCase();
        if (uClean === normUser) {
          u.photo = photoSrc;
          u.hasCustomPhoto = true;
          changed = true;
        }
      });
      if (changed) localStorage.setItem(key, JSON.stringify(list));
    } catch (e) {}
  });

  if (typeof getRegisteredUsers === 'function' && typeof saveRegisteredUsers === 'function') {
    try {
      const storeList = getRegisteredUsers();
      let changed = false;
      storeList.forEach((u) => {
        if (!u || !u.username) return;
        const uClean = String(u.username).replace(/^@/, '').replace(/_/g, ' ').trim().toLowerCase();
        if (uClean === normUser) {
          u.photo = photoSrc;
          u.hasCustomPhoto = true;
          changed = true;
        }
      });
      if (changed) await saveRegisteredUsers(storeList);
    } catch (e) {}
  }

  window.closeProfileAvatarPickerModal();
  if (typeof currentView === 'undefined' || currentView === 'profile') {
    renderProfilePortal();
  }
  const drop = document.getElementById('profile-dropdown');
  if (drop && drop.classList.contains('open')) {
    renderProfileDropdownContent();
  }
}

window.toggleProfileDropdown = function (event) {
  if (event) event.stopPropagation();
  const notifDrop = document.getElementById('notif-dropdown');
  if (notifDrop) notifDrop.classList.remove('open');

  const drop = document.getElementById('profile-dropdown');
  if (!drop) return;
  const isOpening = !drop.classList.contains('open');
  drop.classList.toggle('open');
  if (isOpening) renderProfileDropdownContent();
};

function renderProfileDropdownContent() {
  const drop = document.getElementById('profile-dropdown');
  if (!drop) return;

  const user = getCurrentUserRecord();
  drop.innerHTML = `
    <div class="profile-mini-top centered-profile-top">
      <div class="profile-avatar-circle">
        ${user.photo ? `<img src="${escapeProfileAttr(user.photo)}" alt="Profile Photo" onerror="handleDisplayedAvatarError(this)">` : getDefaultAvatarSVG()}
      </div>
      <div class="profile-mini-meta">
        <div class="profile-mini-name">${escapeProfileHTML(user.fullName)}</div>
        <div class="profile-mini-user">@${escapeProfileHTML(user.username)}</div>
        <div class="profile-mini-id">ID: <strong>${escapeProfileHTML(user.customerId)}</strong></div>
      </div>
    </div>
    <div class="dropdown-footer">
      <button type="button" class="form-btn" style="padding: 8px; font-size: 0.82rem; margin-top: 0;" onclick="openFullProfilePortal()">
        View Full Profile
      </button>
    </div>
  `;
}

window.openFullProfilePortal = function () {
  const drop = document.getElementById('profile-dropdown');
  if (drop) drop.classList.remove('open');
  if (typeof navigateTo === 'function') {
    navigateTo('profile', false);
  }
};

window.renderProfilePortal = function () {
  const container = document.getElementById('dynamic-content');
  if (!container) return;

  const user = getCurrentUserRecord();
  const rawLoggedIn = (sessionStorage.getItem('loggedInUser') || user.username).trim();
  const isGuardianMinor =
    user.accountChoice === 'MINOR_GUARDIAN' ||
    String(user.idType || '').toLowerCase().includes('guardian') ||
    String(user.accountTypeLabel || '').toLowerCase().includes('guardian');

  const pinKey = `haraya_guardian_pin_${user.username}`;
  const savedPin = user.guardianPin || localStorage.getItem(pinKey) || '';
  const matureUnlocked =
    sessionStorage.getItem(`haraya_guardian_unlocked_${user.username}`) === 'true' ||
    sessionStorage.getItem(`haraya_guardian_unlocked_${rawLoggedIn}`) === 'true';

  container.innerHTML = `
    <div class="section-header-row" style="margin-top: 10px;">
      <div class="section-title-group">
        <div class="section-heading">My Profile</div>
        <div class="section-subtitle">Complete Account & Verification Details</div>
      </div>
    </div>

    <div class="profile-portal-grid">
      <div class="portal-box" style="text-align: center;">
        <button type="button" class="profile-avatar-trigger" onclick="openProfileAvatarPickerModal()" title="Click to change profile picture" aria-label="Change profile picture">
          <div class="profile-avatar-large">
            ${user.photo ? `<img src="${escapeProfileAttr(user.photo)}" alt="Profile Photo" onerror="handleDisplayedAvatarError(this)">` : getDefaultAvatarSVG()}
          </div>
          <span class="profile-avatar-edge-plus" aria-hidden="true">+</span>
        </button>

        <h3 style="margin-top: 14px; font-size: 1.2rem; color: var(--text-cream);">${escapeProfileHTML(user.fullName)}</h3>
        <p style="color: var(--text-muted); font-family: monospace; font-size: 0.92rem; margin-top: 4px;">@${escapeProfileHTML(user.username)}</p>
        <div style="margin-top: 10px; display: inline-block; padding: 4px 12px; border: 1px solid var(--border-brown); border-radius: 4px; font-family: monospace; font-size: 0.85rem;">
          Customer ID: <strong>${escapeProfileHTML(user.customerId)}</strong>
        </div>
        <div style="margin-top: 18px;">
          <button type="button" class="form-btn secondary" style="display: inline-block; width: auto; padding: 8px 16px; font-size: 0.82rem; margin-top: 0;" onclick="openProfileAvatarPickerModal()">
            Change Profile Photo
          </button>
        </div>
      </div>

      <div class="portal-box">
        <div class="profile-section-heading">
          <span>${isGuardianMinor ? "Minor's Personal & Account Information" : 'Personal & Account Information'}</span>
          <span class="profile-section-pill">${escapeProfileHTML(user.accountTypeLabel)}</span>
        </div>

        <div class="summary-row">
          <span class="summary-label">Customer ID</span>
          <span class="summary-value" style="font-family: monospace;">${escapeProfileHTML(user.customerId)}</span>
        </div>
        <div class="summary-row">
          <span class="summary-label">Full Name</span>
          <span class="summary-value">${escapeProfileHTML(user.fullName)}</span>
        </div>
        <div class="summary-row">
          <span class="summary-label">Username</span>
          <span class="summary-value" style="font-family: monospace;">@${escapeProfileHTML(user.username)}</span>
        </div>
        <div class="summary-row">
          <span class="summary-label">Gender</span>
          <span class="summary-value">${escapeProfileHTML(user.gender)}</span>
        </div>
        <div class="summary-row">
          <span class="summary-label">Date of Birth</span>
          <span class="summary-value">${escapeProfileHTML(user.dob)}</span>
        </div>
        <div class="summary-row">
          <span class="summary-label">Age</span>
          <span class="summary-value">${escapeProfileHTML(user.age)} years old</span>
        </div>
        <div class="summary-row">
          <span class="summary-label">Account Type</span>
          <span class="summary-value">${escapeProfileHTML(user.accountTypeLabel)}</span>
        </div>
        <div class="summary-row">
          <span class="summary-label">Type of ID</span>
          <span class="summary-value">${escapeProfileHTML(user.idType)}</span>
        </div>
        <div class="summary-row">
          <span class="summary-label">Date of Signing-Up</span>
          <span class="summary-value">${escapeProfileHTML(user.signupReadable)}</span>
        </div>

        ${isGuardianMinor && user.guardian ? `
          <div class="profile-guardian-section">
            <div class="profile-section-heading">
              <span>Guardian's Information</span>
              <span class="profile-section-pill">Verified 18+</span>
            </div>
            <div class="summary-row">
              <span class="summary-label">Guardian Full Name</span>
              <span class="summary-value">${escapeProfileHTML(user.guardian.fullName)}</span>
            </div>
            <div class="summary-row">
              <span class="summary-label">Guardian Gender</span>
              <span class="summary-value">${escapeProfileHTML(user.guardian.gender)}</span>
            </div>
            <div class="summary-row">
              <span class="summary-label">Guardian Date of Birth</span>
              <span class="summary-value">${escapeProfileHTML(user.guardian.dob)}</span>
            </div>
            <div class="summary-row">
              <span class="summary-label">Guardian Age</span>
              <span class="summary-value">${escapeProfileHTML(user.guardian.age)}</span>
            </div>
            <div class="summary-row">
              <span class="summary-label">Guardian Valid ID</span>
              <span class="summary-value">${escapeProfileHTML(user.guardian.idType)}</span>
            </div>
          </div>
        ` : ''}

        ${isGuardianMinor ? `
          <div class="guardian-pin-panel">
            <h4 style="color: var(--accent-primary); font-size: 0.98rem; margin-bottom: 6px;">
              Guardian PIN (Minor + Guardian's Credentials)
            </h4>
            <p style="font-size: 0.82rem; color: var(--text-muted); line-height: 1.5; margin-bottom: 12px;">
              Mature (18+) content is hidden by default on this minor account. A guardian can set or enter a 4-digit PIN below to manage mature content access.
            </p>
            ${!savedPin ? `
              <div style="display: flex; gap: 10px; align-items: center; flex-wrap: wrap;">
                <input type="password" id="new-guardian-pin" maxlength="4" pattern="\\d{4}" placeholder="Set 4-digit PIN"
                  style="max-width: 170px; padding: 9px 12px; background: var(--bg-input); border: 1px solid var(--border-brown); border-radius: 4px; color: var(--text-cream); font-family: monospace; letter-spacing: 3px;">
                <button type="button" class="form-btn" style="width: auto; padding: 9px 18px; margin-top: 0; font-size: 0.85rem;" onclick="saveGuardianPin()">
                  Save Guardian PIN
                </button>
              </div>
            ` : `
              <div style="display: flex; justify-content: space-between; align-items: center; background: rgba(20, 18, 16, 0.9); padding: 10px 14px; border-radius: 6px; border: 1px solid var(--border-brown); margin-bottom: 12px;">
                <span style="font-size: 0.85rem; color: var(--text-muted);">Registered Guardian PIN:</span>
                <strong style="font-family: monospace; letter-spacing: 3px; color: var(--accent-primary);">•••• (Active)</strong>
              </div>
              <div style="display: flex; gap: 10px; align-items: center; flex-wrap: wrap;">
                <input type="password" id="verify-guardian-pin" maxlength="4" placeholder="Enter 4-digit PIN"
                  style="max-width: 170px; padding: 9px 12px; background: var(--bg-input); border: 1px solid var(--border-brown); border-radius: 4px; color: var(--text-cream); font-family: monospace; letter-spacing: 3px;">
                <button type="button" class="form-btn" style="width: auto; padding: 9px 16px; margin-top: 0; font-size: 0.85rem;" onclick="toggleGuardianMatureAccess()">
                  ${matureUnlocked ? 'Lock 18+ Content' : 'Unlock 18+ Content'}
                </button>
              </div>
            `}
            <span id="guardian-pin-msg" class="error-msg" style="margin-top: 8px;"></span>
          </div>
        ` : ''}
      </div>
    </div>
  `;
};

function compressProfilePhotoFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = (ev) => {
      const img = new Image();
      img.onerror = () => resolve(ev.target.result);
      img.onload = () => {
        try {
          const size = 320;
          const side = Math.min(img.width, img.height);
          const sx = Math.floor((img.width - side) / 2);
          const sy = Math.floor((img.height - side) / 2);
          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
          resolve(canvas.toDataURL('image/jpeg', 0.84));
        } catch (e) {
          resolve(ev.target.result);
        }
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  });
}

window.handleProfilePhotoUpload = async function (event) {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const dataUrl = await compressProfilePhotoFile(file);
    await saveSelectedProfilePhoto(dataUrl);
  } catch (err) {}
};

window.saveGuardianPin = async function () {
  const rawUser = (sessionStorage.getItem('loggedInUser') || '').trim();
  const username = rawUser.replace(/^@/, '').trim();
  const customerId = (sessionStorage.getItem('loggedInCustomerId') || '').trim().toUpperCase();
  const normUser = username.replace(/_/g, ' ').toLowerCase();
  const pinInput = document.getElementById('new-guardian-pin');
  const msgEl = document.getElementById('guardian-pin-msg');
  const pin = pinInput ? pinInput.value.trim() : '';

  if (!/^\d{4}$/.test(pin)) {
    msgEl.style.color = 'var(--status-err)';
    msgEl.innerText = 'Please enter a valid 4-digit numeric PIN.';
    return;
  }

  try {
    localStorage.setItem(`haraya_guardian_pin_${username}`, pin);
    if (rawUser) localStorage.setItem(`haraya_guardian_pin_${rawUser}`, pin);
  } catch (e) {}

  ['haraya_registered_users', 'haraya_user_profiles'].forEach((key) => {
    try {
      const list = JSON.parse(localStorage.getItem(key) || '[]');
      if (!Array.isArray(list)) return;
      let changed = false;
      list.forEach((u) => {
        if (!u) return;
        const uId = String(u.customerId || u.userId || '').trim().toUpperCase();
        const uClean = String(u.username || '').replace(/^@+/, '').replace(/_/g, ' ').trim().toLowerCase();
        if ((customerId && uId === customerId) || (normUser && uClean === normUser)) {
          u.guardianPin = pin;
          changed = true;
        }
      });
      if (changed) localStorage.setItem(key, JSON.stringify(list));
    } catch (e) {}
  });

  if (window.HARAYA_API_BASE) {
    try {
      await fetch(`${window.HARAYA_API_BASE}/api/users`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customerId, username, guardianPin: pin })
      });
    } catch (e) {}
  }

  renderProfilePortal();
};

window.toggleGuardianMatureAccess = function () {
  const rawUser = (sessionStorage.getItem('loggedInUser') || '').trim();
  const username = rawUser.replace(/^@/, '');
  const entered = (document.getElementById('verify-guardian-pin')?.value || '').trim();
  const userRec = getCurrentUserRecord();
  const saved = (userRec && userRec.guardianPin) || localStorage.getItem(`haraya_guardian_pin_${username}`);
  const msgEl = document.getElementById('guardian-pin-msg');

  if (entered !== saved) {
    msgEl.style.color = 'var(--status-err)';
    msgEl.innerText = 'Incorrect Guardian PIN.';
    return;
  }

  const keyClean = `haraya_guardian_unlocked_${username}`;
  const keyRaw = `haraya_guardian_unlocked_${rawUser}`;
  const currentlyUnlocked =
    sessionStorage.getItem(keyClean) === 'true' ||
    sessionStorage.getItem(keyRaw) === 'true';

  const nextState = currentlyUnlocked ? 'false' : 'true';
  sessionStorage.setItem(keyClean, nextState);
  sessionStorage.setItem(keyRaw, nextState);

  if (typeof renderApp === 'function') {
    renderApp();
  } else {
    renderProfilePortal();
  }
};

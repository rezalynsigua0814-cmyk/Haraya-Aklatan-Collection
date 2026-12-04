// shared/dev-access.js
(function () {
  const DEV_ACCOUNTS = {
    backend: {
      usernames: ['@dev admin', 'dev admin', 'dev_admin'],
      password: 'password123',
      displayUser: '@dev admin',
      role: 'developer',
      redirect: '../backend/developer.html'
    },
    frontend: {
      usernames: ['@dev cust', 'dev cust', 'dev_cust'],
      password: 'password123',
      displayUser: '@dev cust',
      role: 'customer',
      redirect: '../frontend/collection.html'
    }
  };

  function normalizeDevUser(raw) {
    return String(raw || '')
      .trim()
      .toLowerCase()
      .replace(/[\s_]+/g, ' ');
  }

  window.isDeveloperAccount = function (usernameOrRecord) {
    const raw =
      typeof usernameOrRecord === 'string'
        ? usernameOrRecord
        : (usernameOrRecord && (usernameOrRecord.username || usernameOrRecord.role)) || '';
    const norm = normalizeDevUser(raw);
    if (norm === 'developer' || norm.startsWith('@dev ') || norm.startsWith('dev ')) {
      return true;
    }
    const allDevNames = [
      ...DEV_ACCOUNTS.backend.usernames,
      ...DEV_ACCOUNTS.frontend.usernames
    ].map(normalizeDevUser);
    return allDevNames.includes(norm);
  };

  window.tryDeveloperLogin = function (rawUsername, rawPassword) {
    const normUser = normalizeDevUser(rawUsername);
    const pw = String(rawPassword || '');

    for (const [key, acct] of Object.entries(DEV_ACCOUNTS)) {
      const matchedName = acct.usernames.map(normalizeDevUser).includes(normUser);
      if (matchedName && pw === acct.password) {
        sessionStorage.setItem('loggedInUser', acct.displayUser);
        sessionStorage.setItem('loggedInRole', acct.role);

        if (key === 'frontend') {
          sessionStorage.setItem('verifiedAge', '25');
          sessionStorage.setItem('ageGroup', 'ADULT');
          sessionStorage.setItem('accountChoice', 'ADULT');
          sessionStorage.setItem('loggedInAccountType', 'ADULT');
          sessionStorage.setItem('loggedInFirstName', 'Developer');
          sessionStorage.setItem('loggedInLastName', 'Customer');
        }

        return {
          ok: true,
          mode: key,
          user: acct.displayUser,
          role: acct.role,
          redirect: acct.redirect
        };
      }
    }

    return { ok: false };
  };
})();
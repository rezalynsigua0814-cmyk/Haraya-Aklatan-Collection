// Central API Base URL for Cross-Device Sync (Local vs. Live Render Server)
(function () {
  const RENDER_API_BASE = 'https://haraya-aklatan-collection-1.onrender.com';
  const host = window.location.hostname;
  const isLocal =
    host === 'localhost' ||
    host === '127.0.0.1' ||
    window.location.protocol === 'file:' ||
    /^192\.168\.|^10\.|^172\.(1[6-9]|2\d|3[0-1])\./.test(host);

  window.HARAYA_API_BASE = isLocal
    ? `http://${host || 'localhost'}:3000`
    : RENDER_API_BASE;
})();

{
  "users": [
    {
      "username": "@dev admin",
      "password": "password123",
      "role": "developer",
      "firstName": "System",
      "lastName": "Admin",
      "ageGroup": "ADULT",
      "age": 30
    }
  ],
  "categories": [
    "Classic",
    "Poetry",
    "Folklore",
    "Historical Fiction",
    "History",
    "Mystery",
    "Contemporary"
  ],
  "books": [
    {
      "id": 1,
      "bookId": "BK-001",
      "title": "Noli Me Tángere",
      "author": "José Rizal",
      "genre": "Classic",
      "category": "Classic",
      "published": "1887",
      "mature": false,
      "available": true,
      "cover": "https://images.unsplash.com/photo-1544947950-fa07a98d237f?auto=format&fit=crop&q=80&w=400",
      "desc": "José Rizal's foundational 1887 novel exposing the inequities of Spanish colonial rule in the Philippines through the homecoming of Crisostomo Ibarra.",
      "pricing": [
        { "duration": "7 Days", "days": 7, "price": 85 },
        { "duration": "15 Days", "days": 15, "price": 150 },
        { "duration": "30 Days", "days": 30, "price": 250 },
        { "duration": "60 Days", "days": 60, "price": 450 },
        { "duration": "90 Days", "days": 90, "price": 600 }
      ]
    },
    {
      "id": 2,
      "bookId": "BK-002",
      "title": "El Filibusterismo",
      "author": "José Rizal",
      "genre": "Classic",
      "category": "Classic",
      "published": "1891",
      "mature": false,
      "available": true,
      "cover": "https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&q=80&w=400",
      "desc": "The darker, revolutionary sequel to Noli Me Tángere following the mysterious jeweler Simoun as he plots to upend colonial society.",
      "pricing": [
        { "duration": "7 Days", "days": 7, "price": 85 },
        { "duration": "15 Days", "days": 15, "price": 150 },
        { "duration": "30 Days", "days": 30, "price": 250 },
        { "duration": "60 Days", "days": 60, "price": 450 },
        { "duration": "90 Days", "days": 90, "price": 600 }
      ]
    },
    {
      "id": 3,
      "bookId": "BK-003",
      "title": "Florante at Laura",
      "author": "Francisco Balagtas",
      "genre": "Poetry",
      "category": "Poetry",
      "published": "1838",
      "mature": false,
      "available": true,
      "cover": "https://images.unsplash.com/photo-1476275466078-4007374efbbe?auto=format&fit=crop&q=80&w=400",
      "desc": "A masterwork of Tagalog metrical romance (awit) chronicling love, betrayal, and justice in the kingdom of Albania.",
      "pricing": [
        { "duration": "7 Days", "days": 7, "price": 85 },
        { "duration": "15 Days", "days": 15, "price": 150 },
        { "duration": "30 Days", "days": 30, "price": 250 },
        { "duration": "60 Days", "days": 60, "price": 450 },
        { "duration": "90 Days", "days": 90, "price": 600 }
      ]
    },
    {
      "id": 4,
      "bookId": "BK-004",
      "title": "Ibong Adarna",
      "author": "José de la Cruz",
      "genre": "Folklore",
      "category": "Folklore",
      "published": "1850",
      "mature": false,
      "available": true,
      "cover": "https://images.unsplash.com/photo-1532012197267-da84d127e765?auto=format&fit=crop&q=80&w=400",
      "desc": "The beloved corrido about three princes of Berbania on a quest to capture the mythical singing bird whose song cures the king.",
      "pricing": [
        { "duration": "7 Days", "days": 7, "price": 85 },
        { "duration": "15 Days", "days": 15, "price": 150 },
        { "duration": "30 Days", "days": 30, "price": 250 },
        { "duration": "60 Days", "days": 60, "price": 450 },
        { "duration": "90 Days", "days": 90, "price": 600 }
      ]
    },
    {
      "id": 5,
      "bookId": "BK-005",
      "title": "Mga Ibong Mandaragit",
      "author": "Amado V. Hernandez",
      "genre": "Historical Fiction",
      "category": "Historical Fiction",
      "published": "1969",
      "mature": false,
      "available": true,
      "cover": "https://images.unsplash.com/photo-1495446815901-a7297e633e8d?auto=format&fit=crop&q=80&w=400",
      "desc": "A powerful socio-political novel set after World War II exploring agrarian reform, social justice, and national awakening.",
      "pricing": [
        { "duration": "7 Days", "days": 7, "price": 85 },
        { "duration": "15 Days", "days": 15, "price": 150 },
        { "duration": "30 Days", "days": 30, "price": 250 },
        { "duration": "60 Days", "days": 60, "price": 450 },
        { "duration": "90 Days", "days": 90, "price": 600 }
      ]
    },
    {
      "id": 6,
      "bookId": "BK-006",
      "title": "Dekada '70",
      "author": "Lualhati Bautista",
      "genre": "History",
      "category": "History",
      "published": "1983",
      "mature": true,
      "available": true,
      "cover": "https://images.unsplash.com/photo-1543002588-bfa74002ed7e?auto=format&fit=crop&q=80&w=400",
      "desc": "The story of Amanda Bartolome and her family navigating love, conscience, and awakening during the Martial Law era in the 1970s.",
      "pricing": [
        { "duration": "7 Days", "days": 7, "price": 85 },
        { "duration": "15 Days", "days": 15, "price": 150 },
        { "duration": "30 Days", "days": 30, "price": 250 },
        { "duration": "60 Days", "days": 60, "price": 450 },
        { "duration": "90 Days", "days": 90, "price": 600 }
      ]
    },
    {
      "id": 7,
      "bookId": "BK-007",
      "title": "Banaag at Sikat",
      "author": "Lope K. Santos",
      "genre": "Classic",
      "category": "Classic",
      "published": "1906",
      "mature": false,
      "available": true,
      "cover": "https://images.unsplash.com/photo-1524995997946-a1c2e315a42f?auto=format&fit=crop&q=80&w=400",
      "desc": "A landmark Tagalog novel weaving romance with early 20th-century labor movements and social consciousness.",
      "pricing": [
        { "duration": "7 Days", "days": 7, "price": 85 },
        { "duration": "15 Days", "days": 15, "price": 150 },
        { "duration": "30 Days", "days": 30, "price": 250 },
        { "duration": "60 Days", "days": 60, "price": 450 },
        { "duration": "90 Days", "days": 90, "price": 600 }
      ]
    },
    {
      "id": 8,
      "bookId": "BK-008",
      "title": "Po-on (Dusk)",
      "author": "F. Sionil José",
      "genre": "Historical Fiction",
      "category": "Historical Fiction",
      "published": "1984",
      "mature": false,
      "available": true,
      "cover": "https://images.unsplash.com/photo-1481627834876-b7833e8f5570?auto=format&fit=crop&q=80&w=400",
      "desc": "The opening novel of the Rosales Saga following Istak Samson and his family's flight across Luzon during the late 1800s.",
      "pricing": [
        { "duration": "7 Days", "days": 7, "price": 85 },
        { "duration": "15 Days", "days": 15, "price": 150 },
        { "duration": "30 Days", "days": 30, "price": 250 },
        { "duration": "60 Days", "days": 60, "price": 450 },
        { "duration": "90 Days", "days": 90, "price": 600 }
      ]
    },
    {
      "id": 9,
      "bookId": "BK-009",
      "title": "Smaller and Smaller Circles",
      "author": "F.H. Batacan",
      "genre": "Mystery",
      "category": "Mystery",
      "published": "2002",
      "mature": true,
      "available": true,
      "cover": "https://images.unsplash.com/photo-1507842229356-51c61504d3ab?auto=format&fit=crop&q=80&w=400",
      "desc": "Two Jesuit priests use forensic science to track down a serial killer in Payatas, Manila in this award-winning crime novel.",
      "pricing": [
        { "duration": "7 Days", "days": 7, "price": 85 },
        { "duration": "15 Days", "days": 15, "price": 150 },
        { "duration": "30 Days", "days": 30, "price": 250 },
        { "duration": "60 Days", "days": 60, "price": 450 },
        { "duration": "90 Days", "days": 90, "price": 600 }
      ]
    },
    {
      "id": 10,
      "bookId": "BK-010",
      "title": "Ilustrado",
      "author": "Miguel Syjuco",
      "genre": "Contemporary",
      "category": "Contemporary",
      "published": "2008",
      "mature": true,
      "available": true,
      "cover": "https://images.unsplash.com/photo-1457369804613-52c61a468e7d?auto=format&fit=crop&q=80&w=400",
      "desc": "A literary mystery spanning 150 years of Philippine history as a young writer investigates his mentor's sudden death.",
      "pricing": [
        { "duration": "7 Days", "days": 7, "price": 85 },
        { "duration": "15 Days", "days": 15, "price": 150 },
        { "duration": "30 Days", "days": 30, "price": 250 },
        { "duration": "60 Days", "days": 60, "price": 450 },
        { "duration": "90 Days", "days": 90, "price": 600 }
      ]
    }
  ],
  "orders": [],
  "submissions": [],
  "authors": [],
  "incidents": [],
  "notifications": [],
  "wishlists": {}
}

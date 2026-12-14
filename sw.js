const CACHE_NAME = 'rahbar-cache-v8'; // প্রতিবার নতুন বড় পরিবর্তন করলে ভার্সন বদলাবেন (যেমন v8, v9)
const assets = [
  './',
  './index.html',
  './reader.html',
  './icon.png',
  'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css',
  'https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;600;700&display=swap',
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.4.120/pdf.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.4.120/pdf.worker.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/hammer.js/2.0.8/hammer.min.js',
  'https://cdn.jsdelivr.net/npm/sortablejs@1.15.0/Sortable.min.js'
];

// ১. নতুন সার্ভিস ওয়ার্কার ইনস্টল হলেই অপেক্ষা না করে সক্রিয় হতে প্রস্তুত করা
self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      return Promise.all(
        assets.map(url =>
          cache.add(url).catch(() => {
            // কোনো বাইরের ফাইল সাময়িক লোড না হলেও পুরো ইনস্টল যেন আটকে না যায়
          })
        )
      );
    })
  );
});

// ২. পুরনো ক্যাশ মুছে ফেলা এবং খোলা থাকা সব পেজের নিয়ন্ত্রণ সাথে সাথে নেওয়া
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => {
      return Promise.all(
        keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))
      );
    }).then(() => self.clients.claim())
  );
});

// ৩. পেজ ও ফাইলের অনুরোধ সামলানো
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;

  const isHtmlPage =
    e.request.mode === 'navigate' ||
    (e.request.headers.get('accept') && e.request.headers.get('accept').includes('text/html'));

  if (isHtmlPage) {
    // HTML পেজের ক্ষেত্রে আগে নেটওয়ার্ক থেকে তাজা ফাইল আনা, না পেলে ক্যাশ থেকে দেখানো
    e.respondWith(
      fetch(e.request)
        .then(networkRes => {
          if (networkRes && networkRes.status === 200) {
            const copyRes = networkRes.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(e.request, copyRes));
          }
          return networkRes;
        })
        .catch(() => {
          return caches.match(e.request).then(cachedRes => cachedRes || caches.match('./index.html'));
        })
    );
    return;
  }

  // অন্যান্য ফাইল/রিসোর্সের ক্ষেত্রে ক্যাশে থাকলে দেওয়া, না থাকলে নেটওয়ার্ক থেকে এনে ক্যাশে রাখা
  e.respondWith(
    caches.match(e.request).then(cachedRes => {
      if (cachedRes) return cachedRes;

      return fetch(e.request).then(networkRes => {
        if (networkRes && networkRes.status === 200 && e.request.url.startsWith(self.location.origin)) {
          const copyRes = networkRes.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(e.request, copyRes));
        }
        return networkRes;
      });
    })
  );
});

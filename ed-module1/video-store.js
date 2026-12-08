/* video-store.js — ট্রেইনার ভিডিও (লিংক/আপলোড) মডিউল ফোল্ডারে সেভ করে।
   - লিংক: ফোল্ডারের videos.js ফাইলে লেখা হয়
   - আপলোড করা ভিডিও: ফোল্ডারের videos/ সাবফোল্ডারে কপি হয়
   Chrome / Edge: প্রথমবার একবার মডিউল ফোল্ডারটি বেছে দিলেই চলবে।
   অন্য ব্রাউজারে: videos.js ডাউনলোড হবে, সেটি মডিউল ফোল্ডারে রাখুন। */
(function () {
    var DATA = (window.MODULE_VIDEOS && typeof window.MODULE_VIDEOS === 'object') ? window.MODULE_VIDEOS : {};
    var dirHandle = null;
    var canFS = typeof window.showDirectoryPicker === 'function';

    /* ---- IndexedDB: ফোল্ডার হ্যান্ডেল মনে রাখা ---- */
    function idb() {
        return new Promise(function (res, rej) {
            var r = indexedDB.open('rsoa_video_store', 1);
            r.onupgradeneeded = function () { r.result.createObjectStore('h'); };
            r.onsuccess = function () { res(r.result); };
            r.onerror = function () { rej(r.error); };
        });
    }
    function idbGet(k) { return idb().then(function (db) { return new Promise(function (res) { var q = db.transaction('h').objectStore('h').get(k); q.onsuccess = function () { res(q.result); }; q.onerror = function () { res(null); }; }); }).catch(function () { return null; }); }
    function idbSet(k, v) { return idb().then(function (db) { return new Promise(function (res) { var t = db.transaction('h', 'readwrite'); t.objectStore('h').put(v, k); t.oncomplete = res; t.onerror = res; }); }).catch(function () {}); }

    var KEY = 'dir:' + location.pathname;

    function getDir() {
        if (!canFS) return Promise.resolve(null);
        var chain = dirHandle ? Promise.resolve(dirHandle) : idbGet(KEY);
        return chain.then(function (h) {
            if (h) {
                return h.queryPermission({ mode: 'readwrite' }).then(function (p) {
                    return p === 'granted' ? p : h.requestPermission({ mode: 'readwrite' });
                }).then(function (p) { if (p === 'granted') { dirHandle = h; return h; } return pick(); }).catch(function () { return pick(); });
            }
            return pick();
        });
    }
    function pick() {
        return window.showDirectoryPicker({ mode: 'readwrite' }).then(function (h) {
            return h.getFileHandle('index.html').then(function () {
                dirHandle = h; idbSet(KEY, h); return h;
            }, function () {
                alert('⚠️ এটি সঠিক মডিউল ফোল্ডার নয়। যে ফোল্ডারে index.html আছে ঠিক সেই ফোল্ডারটি বেছে নিন।');
                return null;
            });
        }).catch(function () { return null; });
    }

    /* ---- videos.js লেখা ---- */
    function videosJsText() {
        return '/* স্বয়ংক্রিয়ভাবে তৈরি — হাতে সম্পাদনা না করাই ভালো */\nwindow.MODULE_VIDEOS = ' + JSON.stringify(DATA, null, 2) + ';\n';
    }
    function downloadVideosJs() {
        var a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([videosJsText()], { type: 'text/javascript' }));
        a.download = 'videos.js';
        document.body.appendChild(a); a.click(); a.remove();
    }
    function persist() {
        if (!canFS) {
            downloadVideosJs();
            alert('এই ব্রাউজারে সরাসরি ফোল্ডারে সেভ করা যায় না। ডাউনলোড হওয়া videos.js ফাইলটি এই মডিউলের ফোল্ডারে (index.html-এর পাশে) রেখে আগেরটি Replace করুন।\n(সরাসরি সেভের জন্য Chrome বা Edge ব্যবহার করুন।)');
            return Promise.resolve(false);
        }
        return getDir().then(function (dir) {
            if (!dir) return false;
            return dir.getFileHandle('videos.js', { create: true }).then(function (fh) {
                return fh.createWritable();
            }).then(function (w) {
                return w.write(videosJsText()).then(function () { return w.close(); });
            }).then(function () { return true; });
        }).catch(function (e) { alert('ফোল্ডারে সেভ করা যায়নি: ' + e.message); return false; });
    }

    /* ---- আগের ফাংশন ওভাররাইড ---- */
    function entryToUrl(e) {
        if (!e) return '';
        if (e.type === 'file') return 'videos/' + e.name;
        return e.url || '';
    }
    window.getSavedTrainerUrl = function (unitKey) { return entryToUrl(DATA[unitKey]); };

    window.setSavedTrainerUrl = function (unitKey, url) {
        url = (url || '').trim();
        if (url === entryToUrl(DATA[unitKey])) return;
        if (url) { DATA[unitKey] = { type: 'link', url: url }; } else { delete DATA[unitKey]; }
        persist().then(function (ok) {
            if (ok) { var s = document.getElementById('trainerHubStatus'); if (s) s.title = 'ফোল্ডারে সেভ হয়েছে'; }
            if (typeof refreshTrainerHubUI === 'function') refreshTrainerHubUI();
        });
        if (typeof refreshTrainerHubUI === 'function') refreshTrainerHubUI();
    };

    window.loadLocalTrainerVideo = function (event) {
        var file = event.target.files[0];
        if (!file) return;
        var unit = window.currentActiveUnit;
        var safe = unit + '_' + file.name.replace(/[^\w.\-]+/g, '_');
        var play = function () {
            DATA[unit] = { type: 'file', name: safe };
            if (typeof refreshTrainerHubUI === 'function') refreshTrainerHubUI();
            persist().then(function () {
                openVideo('videos/' + safe, 'ট্রেইনার ভিডিও: ' + file.name, unit);
            });
        };
        if (!canFS) {
            alert('এই ব্রাউজারে ফোল্ডারে সরাসরি আপলোড হবে না। ভিডিও ফাইলটি নিজে মডিউল ফোল্ডারের "videos" নামের সাবফোল্ডারে "' + safe + '" নামে রাখুন, আর ডাউনলোড হওয়া videos.js ফাইলটিও ফোল্ডারে রাখুন।\n(সরাসরি আপলোডের জন্য Chrome বা Edge ব্যবহার করুন।)');
            play();
            return;
        }
        getDir().then(function (dir) {
            if (!dir) return null;
            return dir.getDirectoryHandle('videos', { create: true }).then(function (vd) {
                return vd.getFileHandle(safe, { create: true });
            }).then(function (fh) {
                return fh.createWritable().then(function (w) { return file.stream().pipeTo(w); });
            }).then(function () { return true; });
        }).then(function (ok) {
            if (ok) play();
        }).catch(function (e) { alert('ভিডিও ফোল্ডারে কপি করা যায়নি: ' + e.message); });
    };

    /* videos/ পাথের ফাইল সরাসরি <video> ট্যাগে চলবে — openVideo-তে বিদ্যমান "blob:" শাখা সেটি সামলায় */
    var origOpen = window.openVideo;
    window.openVideo = function (src, title, unitKey) {
        var saved = unitKey ? window.getSavedTrainerUrl(unitKey) : '';
        var raw = (saved || src || '').trim();
        if (/^videos\//.test(raw) || /\.(mp4|webm|ogg|mov|m4v)(\?.*)?$/i.test(raw)) {
            if (unitKey) window.currentActiveUnit = unitKey;
            var iframe = document.getElementById('videoPlayerFrame');
            var vid = document.getElementById('directVideoPlayer');
            document.getElementById('videoModalTitle').innerText = title + ' [সেভড ট্রেইনার ভিডিও]';
            var _tv = document.getElementById('trainerVideoUrlInput'); if (_tv) _tv.value = (DATA[unitKey] && DATA[unitKey].type === 'link') ? DATA[unitKey].url : '';
            iframe.style.display = 'none'; iframe.src = '';
            vid.style.display = 'block'; vid.src = raw; vid.play().catch(function () {});
            document.getElementById('videoModal').classList.add('active');
            document.body.style.overflow = 'hidden';
            return;
        }
        return origOpen(src, title, unitKey);
    };

    /* ভিডিও মডাল বন্ধ করলে <video> থামুক */
    if (typeof refreshTrainerHubUI === 'function') refreshTrainerHubUI();
})();

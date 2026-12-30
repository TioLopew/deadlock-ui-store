// Keeps the store page on this PC: after its first visit it opens from the disk, without the network (GitHub away, no
// internet). A newer published page is fetched behind and is there from the next opening on. Only notes.html is touched.
var CACHE = "pn_page", PAGE = new URL("notes.html", self.location).href, SLOW_MS = 4000;

// (a provider's error or login page in its place is not kept)
function fetchPage() {
	return fetch(PAGE, { cache: "no-cache" }).then(function (res) {
		if (!res.ok || res.redirected) throw new Error("HTTP " + res.status);
		return res.clone().text().then(function (text) {
			if (text.indexOf("pn_db") < 0 || !/<\/script>\s*$/.test(text)) throw new Error("not the page");
			return caches.open(CACHE).then(function (c) { return c.put(PAGE, res.clone()); }).then(function () { return res; });
		});
	});
}
function kept() { return caches.open(CACHE).then(function (c) { return c.match(PAGE); }); }

self.addEventListener("install", function (e) { self.skipWaiting(); e.waitUntil(fetchPage()); });
self.addEventListener("activate", function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener("fetch", function (e) {
	var url = new URL(e.request.url);
	if (e.request.method !== "GET" || url.origin + url.pathname !== PAGE) return;
	var fresh = fetchPage();
	e.waitUntil(fresh.catch(function () { }));
	e.respondWith(kept().then(function (old) {
		if (!old) return fresh;
		// (the game loads it anew with a query when it got no answer: the published one then, if it comes soon)
		if (!url.search) return old;
		return Promise.race([fresh, new Promise(function (ok) { setTimeout(function () { ok(old); }, SLOW_MS); })]).catch(function () { return old; });
	}));
});

import sets from "../src/calculator/sets.json" with { type: "json" };

const BAZAAR = "https://api.hypixel.net/v2/skyblock/bazaar";
const FRESH = 5 * 60_000;
const ITEMS = Object.keys(sets.prices);

// also used while Hypixel is down
let last = { asked: 0, body: "" };
let wait = 0;

export default {
	async fetch(request, env, context) {
		const url = new URL(request.url);
		if (url.pathname !== "/prices.json") return env.ASSETS.fetch(request);
		if (request.method !== "GET" && request.method !== "HEAD") return answer("{}", 405);

		const isFresh = () => Date.now() - last.asked < FRESH;
		// shared by the Workers in a data centre. without the query, or each ?x= would ask Hypixel again
		const key = new Request(url.origin + url.pathname);
		if (!isFresh()) {
			const kept = await caches.default.match(key);
			const asked = Number(kept?.headers.get("X-Asked"));
			if (asked > last.asked) last = { asked, body: await kept.text() };
		}
		if (isFresh()) return answer(last.body);
		if (Date.now() >= wait) {
			// one visitor asks, also while Hypixel is down. the others get the last prices
			wait = Date.now() + 30_000;
			try {
				last = { asked: Date.now(), body: JSON.stringify(await bazaar()) };
				// kept for longer than it's fresh, for when Hypixel goes down
				context.waitUntil(caches.default.put(key, new Response(last.body, { headers: { "Cache-Control": "max-age=86400", "X-Asked": last.asked } })));
			} catch (error) {
				console.error(error);
			}
		} else {
			// no prices yet: look if they're in. Cloudflare can stop a request that waits on another visitor's
			for (let i = 0; i < 40 && !last.body; i++) await new Promise((done) => setTimeout(done, 200));
		}
		return last.body ? answer(last.body) : answer("{}", 503);
	},
};

async function bazaar() {
	const response = await fetch(BAZAAR, { signal: AbortSignal.timeout(8000) });
	if (!response.ok) throw new Error(`Hypixel says ${response.status}`);
	return read(await response.text());
}

// 3.7 MB: reading all of it as JSON takes 15 ms and a free Worker gets 10, this takes 2
// Hypixel names it from the other side, sell_summary holds the buy orders
export function read(text) {
	const at = Number(text.match(/"lastUpdated":(\d+)/)?.[1]);
	const found = new Map([...text.matchAll(/"product_id":"([^"]+)","sell_summary":\[\{"amount":\d+,"pricePerUnit":([\d.E]+)/g)].map(([, id, price]) => [id, Number(price)]));
	const prices = Object.fromEntries(ITEMS.filter((id) => found.get(id) > 0).map((id) => [id, found.get(id)]));
	// one item can be without buy orders for a while, most of them missing means the answer changed
	if (!at || Object.keys(prices).length < ITEMS.length / 2) throw new Error("Hypixel's Bazaar answer can't be read");
	return { at, prices };
}

function answer(body, status = 200) {
	return new Response(body, { status, headers: {
		"Content-Type": "application/json",
		"Cache-Control": status === 200 ? "public, max-age=60, s-maxage=300" : "no-store",
		// _headers only counts for files
		"X-Content-Type-Options": "nosniff",
		"X-Robots-Tag": "noindex",
	} });
}

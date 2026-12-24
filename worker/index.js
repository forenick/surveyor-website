// answers /prices.json: the highest Bazaar buy orders of the items the Calculator counts. everything else on the site is a file
import sets from "../src/calculator/sets.json" with { type: "json" };

const BAZAAR = "https://api.hypixel.net/v2/skyblock/bazaar";
const FRESH = 5 * 60_000;
const ITEMS = Object.keys(sets.prices);

// this copy of the Worker's last good answer, also used while Hypixel is down
let last;
let wait = 0;

export default {
	async fetch(request, env, context) {
		const url = new URL(request.url);
		if (url.pathname !== "/prices.json") return env.ASSETS.fetch(request);
		if (request.method !== "GET" && request.method !== "HEAD") return answer("{}", 405);
		if (last && Date.now() - last.asked < FRESH) return answer(last.body);
		if (Date.now() < wait) return last ? answer(last.body) : answer("{}", 503);

		// shared by every copy in the same data centre. without the query, or each ?x= would ask Hypixel again
		const key = new Request(url.origin + url.pathname);
		const kept = await caches.default.match(key);
		if (kept) return kept;
		try {
			last = { asked: Date.now(), body: JSON.stringify(await bazaar()) };
			const response = answer(last.body);
			context.waitUntil(caches.default.put(key, response.clone()));
			return response;
		} catch (error) {
			console.error(error);
			// not once per visitor while Hypixel is down
			wait = Date.now() + 30_000;
			return last ? answer(last.body) : answer("{}", 503);
		}
	},
};

async function bazaar() {
	const response = await fetch(BAZAAR, { signal: AbortSignal.timeout(8000) });
	if (!response.ok) throw new Error(`Hypixel says ${response.status}`);
	return read(await response.text());
}

// 3.7 MB: reading all of it as JSON takes 15 ms and a free Worker gets 10, this takes 2.
// Hypixel names it from the other side, sell_summary holds the buy orders
export function read(text) {
	const at = Number(text.match(/"lastUpdated":(\d+)/)?.[1]);
	const found = new Map([...text.matchAll(/"product_id":"([^"]+)","sell_summary":\[\{"amount":\d+,"pricePerUnit":([\d.E]+)/g)].map(([, id, price]) => [id, Number(price)]));
	const prices = Object.fromEntries(ITEMS.filter((id) => found.get(id) > 0).map((id) => [id, found.get(id)]));
	// an item can be without buy orders for a while, most of them missing means the answer looks different now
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

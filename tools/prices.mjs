// tries worker/index.js without Cloudflare: Hypixel up, down, slow to come back and with an answer that looks different
// run: npm test
import sets from "../src/calculator/sets.json" with { type: "json" };

const problems = [];
const expect = (what, ok, got = "") => { if (!ok) problems.push(`${what} ${got}`.trim()); };
const items = Object.keys(sets.prices);
const product = (id, orders) => `"${id}":{"product_id":"${id}","sell_summary":[${orders.map((p) => `{"amount":5,"pricePerUnit":${p},"orders":1}`).join()}],"buy_summary":[{"amount":1,"pricePerUnit":999999.9,"orders":1}],"quick_status":{}}`;
const bazaar = (part = items) => `{"success":true,"lastUpdated":1798119386441,"products":{${[product("STICK", [1]), product("NOBODY_BUYS", []), ...part.map((id, i) => product(id, i ? [i + 0.5, 0.1] : [1.35000003e7]))].join()}}}`;

// a fresh copy of the Worker with its own clock, cache and Hypixel
let copy = 0;
async function worker(hypixel) {
	const { default: site } = await import(`../worker/index.js?copy=${copy++}`);
	const kept = new Map();
	let asked = 0, now = 1_800_000_000_000;
	globalThis.caches = { default: { match: async (k) => kept.get(k.url)?.clone(), put: async (k, r) => void kept.set(k.url, r) } };
	globalThis.fetch = async () => (asked++, hypixel());
	Date.now = () => now;
	const get = (path = "/prices.json") => site.fetch(new Request(`https://example.test${path}`), { ASSETS: { fetch: async () => new Response("a page") } }, { waitUntil: () => {} });
	return { get, asked: () => asked, later: (ms) => { now += ms; kept.clear(); }, sees: (h) => (hypixel = h) };
}
const up = () => new Response(bazaar()), down = () => new Response("", { status: 503 });
console.error = () => {};

{
	const w = await worker(up);
	const { at, prices } = await (await w.get()).json();
	expect("every item has a price", Object.keys(prices).join() === items.join(), Object.keys(prices).length);
	expect("the highest buy order counts", prices[items[1]] === 1.5 && prices[items[0]] === 13500000.3, JSON.stringify(prices).slice(0, 80));
	expect("it says when the prices are from", at === 1798119386441, at);
	await w.get("/prices.json?x=1");
	expect("Hypixel is asked once in 5 minutes", w.asked() === 1, w.asked());
	expect("everything else is a page", (await (await w.get("/calculator/")).text()) === "a page");
	w.later(6 * 60_000);
	w.sees(down);
	expect("Hypixel down: the last prices stay", (await (await w.get()).json()).at === at);
	await w.get();
	expect("Hypixel down: not asked by every visitor", w.asked() === 2, w.asked());
	w.later(31_000);
	w.sees(up);
	expect("Hypixel back", (await w.get()).status === 200 && w.asked() === 3, w.asked());
}
for (const [what, hypixel] of [["Hypixel down from the start", down], ["no answer from Hypixel", () => Promise.reject(new Error("off"))], ["an answer that looks different", () => new Response(`{"lastUpdated":5,"products":[]}`)], ["most items missing", () => new Response(bazaar(items.slice(0, 5)))]]) {
	const r = await (await worker(hypixel)).get();
	expect(what, r.status === 503 && r.headers.get("Cache-Control") === "no-store", r.status);
}

if (problems.length) {
	console.log(problems.join("\n"));
	process.exit(1);
}
console.log("prices: all good");

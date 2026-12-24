import sets from "../src/calculator/sets.json" with { type: "json" };

const problems = [];
const expect = (what, ok, got = "") => { if (!ok) problems.push(`${what} ${got}`.trim()); };
const items = Object.keys(sets.prices);
const product = (id, orders) => `"${id}":{"product_id":"${id}","sell_summary":[${orders.map((p) => `{"amount":5,"pricePerUnit":${p},"orders":1}`).join()}],"buy_summary":[{"amount":1,"pricePerUnit":999999.9,"orders":1}],"quick_status":{}}`;
const bazaar = (part = items) => `{"success":true,"lastUpdated":1798119386441,"products":{${[product("STICK", [1]), product("NOBODY_BUYS", []), ...part.map((id, i) => product(id, i ? [i + 0.5, 0.1] : [1.35000003e7]))].join()}}}`;

// the query makes a fresh copy, the Worker keeps its last prices in the module
let copy = 0;
async function worker(hypixel, kept = new Map(), now = 1_800_000_000_000) {
	const { default: site } = await import(`../worker/index.js?copy=${copy++}`);
	let asked = 0;
	globalThis.caches = { default: { match: async (k) => kept.get(k.url)?.clone(), put: async (k, r) => void kept.set(k.url, r) } };
	globalThis.fetch = async () => (asked++, hypixel());
	Date.now = () => now;
	const get = (path = "/prices.json") => site.fetch(new Request(`https://example.test${path}`), { ASSETS: { fetch: async () => new Response("a page") } }, { waitUntil: () => {} });
	return { get, asked: () => asked, later: (ms) => { now += ms; }, sees: (h) => (hypixel = h) };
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
{
	const shared = new Map(), start = 1_800_000_000_000;
	await (await worker(up, shared)).get();
	const other = await worker(down, shared, start + 60_000);
	expect("another copy uses the same prices", (await other.get()).status === 200 && other.asked() === 0, other.asked());
	const late = await worker(down, shared, start + 60 * 60_000);
	expect("Hypixel down: a copy that never asked has the last prices too", (await late.get()).status === 200 && late.asked() === 1, late.asked());
}
{
	// the test's clock stands still, so waiting goes by the real one
	const slowly = (hypixel) => () => new Promise((done) => setTimeout(() => done(hypixel()), 50));
	const crowd = (w) => Promise.all(Array.from({ length: 50 }, () => w.get()));
	const w = await worker(slowly(up));
	expect("50 at once, no prices yet: everyone gets them", (await crowd(w)).every((r) => r.status === 200));
	expect("50 at once, no prices yet: Hypixel is asked once", w.asked() === 1, w.asked());
	w.later(6 * 60_000);
	await crowd(w);
	expect("50 at once, old prices: Hypixel is asked once", w.asked() === 2, w.asked());
	w.later(6 * 60_000);
	w.sees(slowly(down));
	expect("50 at once, Hypixel down: the last prices stay", (await crowd(w)).every((r) => r.status === 200));
	expect("50 at once, Hypixel down: asked once", w.asked() === 3, w.asked());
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

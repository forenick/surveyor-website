// the calculator page: every item and list open at every width, and what it shows against the maths itself
import fs from "node:fs";
import { answer, load, read, sold } from "../src/calculator/model.js";

const file = (name) => fs.readFileSync(new URL(`../src/calculator/${name}`, import.meta.url), "utf8");
const [upgrades, sets] = [file("upgrades.json"), file("sets.json")];
const PAGE = "/calculator/";
// a save has names, the maths wants places in the list
const byId = Object.fromEntries(JSON.parse(upgrades).upgrades.map((u) => [u.id, u]));
const placed = (picks) => Object.fromEntries(Object.entries(picks).map(([id, pick]) => {
	// the Relic's other gems are the page's own switch, not in the mod's data
	if (id === "relic_other_gems") return [id, 0];
	const at = byId[id].tiers.findIndex((t) => t.name === pick);
	return [id, typeof pick === "number" ? pick : at >= 0 ? at : (byId[id].replaces?.find((r) => r.name === pick)?.is ?? pick)];
}));
// what the local copy of the site says for /prices.json: everything 10% dearer than the day it was built, two minutes old
export const samplePrices = () => JSON.stringify({ at: Date.now() - 125_000, prices: Object.fromEntries(Object.entries(JSON.parse(sets).prices).map(([id, price]) => [id, price * 1.1])) });
const coins = (v) => (Math.abs(v) >= 950_000 ? `${(Math.abs(v) / 1e6).toFixed(1)}M` : `${Math.round(Math.abs(v) / 1000)}k`);

export async function calculatorPage(open, expect, base) {
	load(upgrades, sets);
	const today = await fetch(`${base}/prices.json`).then((r) => r.json());
	expect("prices of today", Date.now() - today.at < 20 * 60_000, new Date(today.at).toISOString());
	const wait = (ms) => new Promise((r) => setTimeout(r, ms));
	const opened = async (width, height, own = false) => {
		const tab = await open(PAGE, width, height);
		for (let i = 0; i < 60 && !(await tab.run(`!!document.querySelector(".editor .head")`)); i++) await wait(100);
		// the tabs run at the same time and share what the browser keeps, so each remembers its own
		await tab.run(`(() => { const keep = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { window.kept = v; if (${JSON.stringify(own)}) keep.call(this, k, v); }; })()`);
		return tab;
	};
	// what the page shows, and the gear it saved
	const shown = (tab) => tab.run(`({ coins: [...document.querySelectorAll("[data-coins]")].map((e) => e.textContent), rows: Object.fromEntries([...document.querySelectorAll("tr[data-gem]")].map((r) => [r.dataset.gem, [...r.querySelectorAll("td")].map((b) => b.className + " " + b.firstChild.data)])), saved: JSON.parse(window.kept ?? localStorage.calculator ?? '{"from":"maxed","state":"NONE"}') })`);
	const compare = async (tab, what, prices = JSON.parse(sold(JSON.stringify(today.prices)))) => {
		const { coins: big, rows, saved } = await shown(tab);
		const setup = JSON.parse(sets).sets.find((s) => s.id === saved.from) ?? saved.yours;
		const typed = Object.fromEntries(Object.entries(setup.typed ?? {}).map(([k, v]) => [k, read(k, v)]).filter(([, v]) => !Number.isNaN(v)));
		const want = JSON.parse(answer(JSON.stringify({ upgrades: placed(setup.upgrades), perks: setup.perks, state: saved.state, sold: prices, typed })));
		expect(`${what}: coins an hour`, big.every((b) => b === coins(want.green_only)), `${big} for ${coins(want.green_only)}`);
		for (const [gem, row] of Object.entries(want.rows)) {
			const cells = row.gains.map((g, i) => `${row.answers[i]} ${g < 0 ? "\u2212" : ""}${coins(g)}`);
			expect(`${what}: ${gem}`, cells.join() === rows[gem].join(), `${rows[gem]} for ${cells}`);
		}
	};
	const things = `[...document.querySelectorAll("[data-show]")].map((b) => b.dataset.show)`;
	let seen = 0;
	const width = async (w, h) => {
		const tab = await opened(w, h);
		for (const set of ["655", "maxed"]) {
			await tab.run(`document.querySelector('[data-set="${set}"]').click()`);
			for (const thing of await tab.run(things)) {
				const bad = await tab.run(`(() => {
					document.querySelector('[data-show="${thing}"]').click();
					document.querySelectorAll(".editor details").forEach((d) => (d.open = true));
					const box = document.querySelector(".editor"), side = box.getBoundingClientRect(), pad = parseFloat(getComputedStyle(box).paddingRight), sheet = document.querySelector(".sheet");
					const found = [...box.querySelectorAll("*")].filter((e) => e.checkVisibility() && !e.closest(".sr-only, .pic, option, .toggle > .track") && (e.getBoundingClientRect().right > side.right - pad + 9 || (e.matches("button, .name, h2, dt, dd") && e.scrollWidth > e.clientWidth + 1))).map((e) => (e.textContent.trim() || e.className).slice(0, 30));
					if (document.documentElement.scrollWidth > innerWidth || (sheet.open && sheet.scrollWidth > sheet.clientWidth)) found.push("scrolls sideways");
					const small = innerWidth < 600 ? [...box.querySelectorAll("button, select, input, summary")].filter((e) => e.checkVisibility() && e.getBoundingClientRect().height < 24).map((e) => e.textContent.slice(0, 20) + " is too small to tap") : [];
					if (sheet.open) [...box.querySelectorAll("button")].find((b) => b.textContent === "Done").click();
					return [...found, ...small, ...(sheet.open ? ["Done doesn't close it"] : [])];
				})()`);
				seen++;
				expect(`calculator at ${w}, ${set}, ${thing}`, !bad.length, bad.slice(0, 3).join(", "));
			}
			for (const state of ["COLE", "FLASK", "NONE"]) {
				const { off, high } = await tab.run(`(() => {
					document.querySelector('[data-show="Your numbers"]').click();
					const pick = document.querySelector('[data-k="fiesta"]');
					pick.value = "${state}"; pick.dispatchEvent(new Event("change"));
					if (document.querySelector(".sheet").open) document.querySelector(".sheet").close();
					return { off: [...document.querySelectorAll(".answer :is(td, th > span, p, dt)")].filter((e) => e.scrollWidth > e.clientWidth + 1 && !e.matches(":has(.sr-only), .sr-only") && getComputedStyle(e).display !== "inline").map((e) => e.textContent), high: document.querySelector(".answer").offsetHeight };
				})()`);
				expect(`calculator at ${w}, ${set}, ${state}: the answer has cut text`, !off.length, off.slice(0, 4).join(", "));
				if (w >= 960) expect(`calculator at ${w} by ${h}, ${set}, ${state}: the answer fits under the menu`, high <= h - 64 - 24, `${high} px high`);
				await compare(tab, `${set} in ${state} at ${w}`);
			}
		}
		expect(`calculator at ${w} errors`, !tab.errors.length, tab.errors.join(" | "));
		await tab.close();
	};

	const playing = async () => {
		const tab = await opened(1440, 900, true);
		// anything that can be changed, a fixed row of picks so a mistake comes back the same way
		let dice = 7;
		const roll = (n) => (dice = (dice * 48271) % 2147483647) % n;
		for (let i = 0; i < 120; i++) {
			await tab.run(`(() => {
				const all = [...document.querySelectorAll("[data-show]")]; all[${roll(21)}].click();
				const parts = [...document.querySelectorAll(".editor :is(select, input, [role=switch], [role=radio])")].filter((e) => !e.matches(":disabled"));
				const e = parts[${roll(997)} % parts.length];
				if (e?.matches("select")) { e.selectedIndex = ${roll(50)} % e.options.length; e.dispatchEvent(new Event("change")); }
				else if (e?.matches("input")) { e.value = ["3", "1.5M", "banana", "2:00", "40%", ""][${roll(6)}]; e.dispatchEvent(new Event("input")); e.dispatchEvent(new Event("change")); }
				else e?.click();
			})()`);
			if (i % 10 === 9) await compare(tab, `after ${i + 1} changes`);
		}
		const before = await shown(tab);
		await tab.run(`document.querySelector('[data-set="maxed"]').click()`);
		await tab.run(`document.querySelector('[data-set="yours"]').click()`);
		expect("your gear comes back after a look at a set", JSON.stringify(await shown(tab)) === JSON.stringify(before));
		for (const [what, save] of [["your gear after a reload", null], ["a damaged save", `{"from":"yours","yours":{"upgrades":{"drill_base":99,"nope":1,"wisp":"x"},"perks":{"mining_speed":9000},"typed":{"setup":5}},"state":"?"}`], ["a save that isn't one", "{"], ["a save of a set that's gone", `{"from":"old","yours":{"upgrades":{"drill_base":"Divan's Drill"},"perks":{},"typed":{}},"state":"NONE"}`]]) {
			if (save) await tab.run(`localStorage.calculator = ${JSON.stringify(save)}`);
			await tab.send("Page.reload");
			await wait(300);
			for (let i = 0; i < 60 && !(await tab.run(`!!document.querySelector(".editor .head") && !document.querySelector(".is-waiting")`)); i++) await wait(100);
			if (save) {
				// it's only written over by a change, and that has to work too
				await tab.run(`document.querySelector('[data-show="wisp"]').click(); document.querySelector('[data-k="wisp"]').selectedIndex = 1; document.querySelector('[data-k="wisp"]').dispatchEvent(new Event("change"))`);
				await compare(tab, what);
			} else expect(what, JSON.stringify(await shown(tab)) === JSON.stringify(before));
		}
		// a set changed by accident gives your gear back
		const gear = async () => JSON.stringify((await shown(tab)).saved.yours);
		const mine = await gear();
		await tab.run(`document.querySelector('[data-set="655"]').click(); document.querySelector('[data-show="mammoth_pet"]').click(); document.querySelector('.editor [role=switch], .editor select').matches("select") ? 0 : document.querySelector('.editor [role=switch]').click()`);
		expect("a changed set takes the place of your gear", (await gear()) !== mine && (await tab.run(`document.querySelector(".undo").checkVisibility()`)));
		await tab.run(`document.querySelector(".undo button").click()`);
		expect("Undo gives your gear back", (await gear()) === mine && !(await tab.run(`document.querySelector(".undo").checkVisibility()`)));
		// new prices while the page is open, and gear another tab saved in the meantime
		await tab.run(`document.querySelector('[data-set="maxed"]').click(); document.querySelector('[data-show="Your numbers"]').click(); document.querySelector('[data-k="fiesta"]').focus()`);
		const field = () => tab.run(`document.querySelector('[data-k="num:coins_per_spawn"]').value`);
		const old = await field();
		await tab.run(`(() => { const get = window.fetch; window.fetch = async (url, o) => { if (url !== "/prices.json") return get(url, o); const r = await (await get(url)).json(); for (const id in r.prices) r.prices[id] *= 3; return new Response(JSON.stringify(r)); };
			localStorage.setItem("calculator", "newer"); const now = Date.now; Date.now = () => now() + 6 * 60000; document.dispatchEvent(new Event("visibilitychange")); })()`);
		for (let i = 0; i < 40 && (await field()) === old; i++) await wait(100);
		expect("new prices show in Your numbers, also with a control in use", (await field()) !== old, old);
		expect("new prices don't save", (await tab.run(`localStorage.calculator`)) === "newer");
		// a row of gems: one stop for Tab, the arrow keys move in it
		await tab.run(`document.querySelector('[data-set="maxed"]').click(); document.querySelector('[data-show="divan_helmet"]').click(); document.querySelector('.gems [tabindex="0"]').focus()`);
		await tab.key("ArrowLeft", { windowsVirtualKeyCode: 37 });
		expect("the arrow keys move a gem", (await tab.run(`document.activeElement.ariaLabel + document.activeElement.ariaChecked`)) === "Flawless Ambertrue", await tab.run(`document.activeElement.outerHTML.slice(0, 80)`));
		expect("one stop for Tab per row of gems", await tab.run(`[...document.querySelectorAll(".gems")].every((g) => g.querySelectorAll('button[tabindex="0"]').length === 1)`));
		const age = () => tab.run(`document.querySelector("[data-prices]").textContent`);
		expect("the page says how old its prices are", /^from (a minute ago|\d+ minutes? ago)$/.test(await age()), await age());
		await tab.send("Network.setBlockedURLs", { urls: ["*/prices.json"] });
		await tab.run(`localStorage.clear()`);
		await tab.send("Page.reload");
		await wait(1500);
		expect("without prices it names the day they're from", /^of \d+ \w+ \d{4}$/.test(await age()), await age());
		await compare(tab, "without prices", {});
		expect("calculator errors", !tab.errors.length, tab.errors.join(" | "));
		await tab.close();
	};
	await Promise.all([width(1440, 900), width(1366, 768), width(1024, 768), width(820, 900), width(375, 812), width(320, 700), playing()]);
	return `${seen} things opened, 120 changes`;
}

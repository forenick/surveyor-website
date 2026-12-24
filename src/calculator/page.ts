import { calculator, type Calculator, type State } from "./index";
import { ago, first, watch, type Bazaar } from "./prices";
import { drawAnswer } from "./answer";
import { setPic } from "./dom";
import { Editor, type Shared } from "./editor";
import { asked, FIESTA, Gear, LISTS, mainStats, NUMBERS, PERKS, SLOTS, statsIn, type Setup } from "./gear";

const tool = document.querySelector<HTMLElement>("[data-calculator]")!;
const find = <E extends HTMLElement = HTMLElement>(query: string) => document.querySelector<E>(query)!;
const answerBox = find(".answer"), editorBox = find(".editor"), sheet = find<HTMLDialogElement>(".sheet"), status = find("[role=status]");

// what was picked stays in this browser. a browser that keeps nothing (private windows) still works
const KEY = "calculator";
interface Saved {
	from: string;
	yours?: Partial<Setup>;
	state: State;
}
function load(): Saved | undefined {
	try { return JSON.parse(localStorage.getItem(KEY) ?? "null") ?? undefined; } catch { return undefined; }
}
function save(saved: Saved) {
	try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* full or not allowed */ }
}

const saved = load();
// the page comes with Maxed's numbers, don't show those as someone's own
if (saved) tool.classList.add("is-waiting");

function start(calc: Calculator, bazaar: Bazaar | undefined) {
	const gear = new Gear(calc.data);
	const sets = calc.sets.map((s) => ({ ...s, setup: () => gear.clean(s) }));
	const setOf = (id: string) => sets.find((s) => s.id === id);
	// a set can be gone since the save
	let from = saved && setOf(saved.from) ? saved.from : saved?.yours ? "yours" : sets.at(-1)!.id;
	let yours = saved?.yours && gear.clean(saved.yours);
	// your gear from before a changed set took its place
	let replaced: Setup | undefined;
	const s: Shared = {
		calc, gear,
		setup: setOf(from)?.setup() ?? yours!,
		state: FIESTA.find((f) => f.state === saved?.state)?.state ?? "NONE",
		sold: {}, typed: {}, answer: undefined!,
		// every change of gear or a number makes it yours, the Fiesta isn't gear
		changed() {
			const set = setOf(from)?.setup();
			if (set && !same(set, s.setup)) {
				from = "yours";
				if (yours && !same(yours, s.setup)) replaced = yours;
			}
			if (from === "yours") yours = s.setup;
			work();
			board();
		},
		close: shut,
	};
	const editor = new Editor(editorBox, s);

	let before: Record<string, string> = {}, later: ReturnType<typeof setTimeout> | undefined;
	function work(quiet = false) {
		s.typed = Object.fromEntries(Object.entries(s.setup.typed).map(([key, text]) => [key, calc.read(key, text)]).filter(([, v]) => v !== null));
		s.answer = calc.answer(asked(s.setup, s.state, s.sold, s.typed));
		drawAnswer(answerBox, s.answer, s.state, from === "yours" ? "Your gear makes" : `A ${setOf(from)!.name}${/setup$/.test(setOf(from)!.name) ? "" : " setup"} makes`);
		document.querySelectorAll(".gives dd").forEach((e, i) => (e.textContent = mainStats(s.answer.gives)[i].value));
		// a screen reader hears what a change moved, once it's quiet
		const now = Object.fromEntries([...statsIn("shaft", s.answer.gives).map((x) => [x.name, x.value]), ["Coins an hour", find("[data-coins]").textContent!]]);
		const moved = Object.keys({ ...before, ...now }).filter((k) => before[k] !== now[k]).map((k) => `${k} ${now[k] ?? 0}`);
		before = now;
		clearTimeout(later);
		if (moved.length && !quiet) later = setTimeout(() => (status.textContent = moved.join(", ")), 500);
		// new prices don't save: another tab can have newer gear
		if (!quiet) save({ from, yours: yours && gear.named(yours), state: s.state });
	}

	const narrow = matchMedia("(max-width: 59.9375em)"), two = matchMedia("(max-width: 74.9375em)"), calm = matchMedia("(prefers-reduced-motion: reduce)");
	const buttons = [...tool.querySelectorAll<HTMLButtonElement>("[data-show]")];
	function board() {
		find(".undo").hidden = !replaced;
		tool.querySelectorAll<HTMLButtonElement>("[data-set]").forEach((b) => {
			b.setAttribute("aria-pressed", String(b.dataset.set === from));
			if (b.dataset.set === "yours") b.disabled = !yours;
		});
		for (const b of buttons) {
			const key = b.dataset.show!, slot = SLOTS.find((x) => x.id === key);
			b.setAttribute("aria-pressed", String(!narrow.matches && editor.shown === key));
			if (!slot) {
				b.querySelector("span")!.textContent = countOf(key);
				continue;
			}
			const u = gear.get(key), picked = gear.optionAt(u, s.setup.upgrades[key]);
			b.classList.toggle("off", !picked);
			b.setAttribute("aria-label", `${slot.word}: ${picked?.name ?? "none"}`);
			setPic(b.querySelector<HTMLElement>(".pic")!, (picked ?? gear.optionsOf(u).at(-1)!).icon);
		}
	}
	function countOf(list: string): string {
		if (list === PERKS) return `${gear.perks.filter((p) => s.setup.perks[p.id] === p.max).length} of ${gear.perks.length} maxed`;
		if (list === NUMBERS) return [s.state !== "NONE" && "Fiesta", Object.keys(s.typed).length && `${Object.keys(s.typed).length} typed`].filter(Boolean).join(", ");
		const ups = LISTS.find((l) => l.name === list)!.groups.flat().flatMap((g) => gear.inGroup(g));
		return `${ups.filter((u) => s.setup.upgrades[u.id] !== undefined).length} of ${ups.length}`;
	}

	function startFrom(id: string) {
		from = id;
		s.setup = setOf(from)?.setup() ?? yours!;
		replaced = undefined;
		work();
		board();
		editor.draw();
	}
	tool.querySelectorAll<HTMLButtonElement>("[data-set]").forEach((b) => (b.onclick = () => startFrom(b.dataset.set!)));
	find(".undo button").onclick = () => {
		yours = replaced;
		startFrom("yours");
		find('[data-set="yours"]').focus();
	};
	// gear filled in in another tab
	addEventListener("storage", (e) => {
		if (e.key !== KEY || from === "yours") return;
		const other = load()?.yours;
		if (other) yours = gear.clean(other);
		board();
	});

	// a phone gets the picked thing as a sheet over the gear, a window with two columns gets it under the gear
	buttons.forEach((b) => (b.onclick = () => {
		editor.shown = b.dataset.show!;
		editor.draw();
		board();
		if (narrow.matches) {
			sheet.showModal();
			sheet.scrollTop = 0;
		} else if (two.matches) {
			editorBox.focus({ preventScroll: true });
			editorBox.scrollIntoView({ block: "nearest", behavior: calm.matches ? "auto" : "smooth" });
		}
	}));
	function shut() {
		sheet.close();
	}
	sheet.onclick = (e) => { if (e.target === sheet) shut(); };
	// back on the slot of what was open, also after Previous or Next
	sheet.onclose = () => buttons.find((b) => b.dataset.show === editor.shown)?.focus();
	function seat() {
		if (narrow.matches) sheet.append(editorBox);
		else {
			if (sheet.open) sheet.close();
			find(".gear").after(editorBox);
		}
		editor.draw();
		board();
	}
	narrow.addEventListener("change", seat);

	function tell() {
		if (bazaar) find("[data-prices]").textContent = ago(bazaar.at);
	}
	function use(got: Bazaar | undefined) {
		bazaar = got;
		if (got) s.sold = calc.sold(got.prices);
		work(true);
		tell();
	}
	use(bazaar);
	seat();
	// slower than the page waited for
	if (!bazaar) first.then((got) => { if (got) { use(got); editor.refresh(); } });
	watch((got) => { use(got); editor.refresh(); }, tell);
	tool.classList.remove("is-waiting");
}

const same = (a: Setup, b: Setup) => {
	const flat = (x: Setup) => JSON.stringify([x.upgrades, x.perks, x.typed].map((part) => Object.entries(part).sort(([p], [q]) => (p < q ? -1 : 1))));
	return flat(a) === flat(b);
};

// the answer stays in view: under the menu when it fits the window, else with its last line at the bottom
const stick = () => {
	const menu = find("body > header").offsetHeight + 24;
	answerBox.style.top = `${Math.min(menu, innerHeight - answerBox.offsetHeight - 24)}px`;
};
addEventListener("resize", stick);
new ResizeObserver(stick).observe(answerBox);
const dock = find(".dock");
new IntersectionObserver(([e]) => (dock.hidden = e.isIntersecting)).observe(answerBox);

// the first answer waits a moment for today's prices, so the numbers don't jump
const soon = Promise.race([first, new Promise<undefined>((done) => setTimeout(done, 500))]);
Promise.all([calculator(), soon]).then(([calc, bazaar]) => start(calc, bazaar)).catch((error) => {
	console.error(error);
	tool.classList.remove("is-waiting");
	editorBox.replaceChildren("The Calculator didn't load. Reload the page to try again.");
});

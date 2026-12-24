// the picked thing: one item with everything on it, or one list
import type { Answer, Calculator, State } from "./index";
import { arrow, el, hasPic, pic } from "./dom";
import { asked, FIESTA, Gear, gemIcon, GEM_TIER, labels, LISTS, NUMBERS, NUMS, PERKS, SLOTS, statsIn, type Setup, type Upgrade } from "./gear";

export interface Shared {
	calc: Calculator;
	gear: Gear;
	setup: Setup;
	state: State;
	// what a player gets for one of each today. empty = the prices of the day the site was built
	sold: Record<string, number>;
	answer: Answer;
	// the setup's typed numbers the maths can read
	typed: Record<string, number>;
	changed(): void;
	close(): void;
}

const ORDER = [...SLOTS.map((s) => s.id), ...LISTS.map((l) => l.name)];
const wordOf = (key: string) => SLOTS.find((s) => s.id === key)?.word ?? key;

export class Editor {
	shown = SLOTS[0].id;
	private stats: () => Record<string, number> = () => ({});
	// new prices change what the numbers start from
	refresh = () => {};

	constructor(private readonly box: HTMLElement, private readonly s: Shared) {}

	draw(focus?: string) {
		const slot = SLOTS.find((x) => x.id === this.shown);
		const key = focus ?? (this.box.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.k : undefined);
		const done = el("button", { type: "button", class: "done sheet-only" }, "Done");
		done.onclick = () => this.s.close();
		this.refresh = () => {};
		const body = slot ? this.item(slot.id, done) : this.list(this.shown, done);
		this.box.replaceChildren(...body, el("div", { class: "foot" }), this.nav());
		this.foot();
		if (key) this.box.querySelector<HTMLElement>(`[data-k="${CSS.escape(key)}"]`)?.focus({ preventScroll: true });
	}

	private item(id: string, done: HTMLElement): HTMLElement[] {
		const { gear, setup } = this.s;
		const slot = SLOTS.find((x) => x.id === id)!;
		const u = gear.get(id), options = gear.optionsOf(u);
		const picked = gear.optionAt(u, setup.upgrades[id]);
		const rows = gear.rowsOf(slot, setup);
		const head = el("div", { class: picked ? "head" : "head off" }, pic((picked ?? options.at(-1)!).icon));
		if (options.length > 1) head.append(el("h2", { id: "edit-h", class: "sr-only" }, slot.word), this.dropdown(u, slot.word, false));
		else {
			const have = el("button", { type: "button", class: "track", role: "switch", "aria-checked": String(!!picked), "aria-label": `You have ${options[0].name}`, "data-k": id });
			have.onclick = () => this.set(u, picked ? undefined : options[0].value, id);
			head.append(el("h2", { id: "edit-h" }, options[0].name), have);
		}
		head.append(done);
		this.stats = () => this.s.calc.gives(this.ask(), [id, ...gear.rowsOf(slot, setup).map((x) => x.id)]);
		return [head, el("fieldset", { disabled: !picked }, ...this.parts(rows))];
	}

	private list(name: string, done: HTMLElement): HTMLElement[] {
		const { gear, setup } = this.s;
		const head = el("div", { class: "head" }, el("h2", { id: "edit-h" }, name), done);
		if (name === PERKS) {
			// what the whole gear gives, less what isn't a perk
			this.stats = () => {
				const rest = this.s.calc.gives(this.ask(), gear.upgrades.map((u) => u.id));
				return Object.fromEntries(Object.entries(this.s.answer.gives).map(([k, v]) => [k, v - (rest[k] ?? 0)]));
			};
			const levels = (max: number) => Array.from({ length: max + 1 }, (_, i) => i);
			return [head, el("div", { class: "part" }, ...gear.perks.map((p) => this.stepper(`perk:${p.id}`, p.name, levels(p.max), setup.perks[p.id], (v) => (setup.perks[p.id] = v))))];
		}
		if (name === NUMBERS) {
			this.stats = () => ({});
			return [head, this.numbers(), el("details", {}, el("summary", {}, "What these mean"), el("dl", {}, ...NUMS.flatMap((n) => [el("dt", {}, n.name), el("dd", {}, n.text)])))];
		}
		const groups = LISTS.find((l) => l.name === name)!.groups.map((gs) => gs.flatMap((g) => gear.inGroup(g)));
		this.stats = () => this.s.calc.gives(this.ask(), groups.flat().map((u) => u.id));
		const food = name === "Shops and food" && el("p", { class: "fine note" }, "A Cold Resistance potion, Filet O' Fortune and Pristine Potato are always counted, without what they cost.");
		return [head, ...groups.flatMap((g) => this.parts(g)), ...(food ? [food] : [])];
	}

	private ask() {
		return asked(this.s.setup, this.s.state, this.s.sold, this.s.typed);
	}

	private set(u: Upgrade, pick: number | string | undefined, focus: string) {
		if (pick === undefined) delete this.s.setup.upgrades[u.id];
		else this.s.setup.upgrades[u.id] = pick;
		this.s.changed();
		this.draw(focus);
	}

	private parts(ups: Upgrade[]): HTMLElement[] {
		return this.s.gear.parts(ups).map((p) => el("div", { class: "part" }, ...p.map((u) => this.row(u, ups))));
	}

	private row(u: Upgrade, around: Upgrade[]): HTMLElement {
		const { gear, setup } = this.s;
		const name = gear.rowName(u, around), pick = setup.upgrades[u.id];
		switch (gear.kind(u)) {
			case "Pick": return el("div", { class: "row" }, el("span", { class: "name" }, name), this.dropdown(u, name, true));
			case "Gems": return this.gems(u, name);
			case "Have": {
				const b = el("button", { type: "button", class: "row toggle", role: "switch", "aria-checked": String(pick !== undefined), "data-k": u.id }, el("span", { class: "name" }, name), el("span", { class: "track" }));
				b.onclick = () => this.set(u, pick === undefined ? gear.optionsOf(u)[0].value : undefined, u.id);
				return b;
			}
			case "Level": {
				const levels = gear.levels(u);
				return this.stepper(u.id, name, [0, ...levels], typeof pick === "number" ? levels[pick] : 0, (v) => {
					if (v) setup.upgrades[u.id] = levels.indexOf(v);
					else delete setup.upgrades[u.id];
				});
			}
		}
	}

	private dropdown(u: Upgrade, label: string, brief: boolean): HTMLSelectElement {
		const options = this.s.gear.optionsOf(u), short = labels(options), pick = this.s.setup.upgrades[u.id];
		const select = el("select", { class: "field", "aria-label": label, "data-k": u.id });
		if (u.id !== "drill_base") select.append(el("option", { value: "" }, "None"));
		options.forEach((o, i) => select.append(el("option", { value: o.value }, brief && short.every((x) => x) ? short[i] : o.name)));
		select.value = String(pick ?? "");
		select.onchange = () => this.set(u, options.find((o) => String(o.value) === select.value)?.value, u.id);
		return select;
	}

	private gems(u: Upgrade, name: string): HTMLElement {
		const id = `n-${u.id}`, options = this.s.gear.optionsOf(u), now = this.s.setup.upgrades[u.id];
		const choices = [{ value: undefined, name: "None" }, ...options];
		const buttons = choices.map((o) => {
			const [, tier, gem] = o.name.match(GEM_TIER) ?? [];
			const icon = gem && gemIcon(gem, tier);
			const on = o.value === now;
			return el("button", { type: "button", role: "radio", "aria-checked": String(on), "aria-label": o.name, title: gem && o.name, tabindex: on ? 0 : -1, "data-k": `${u.id}:${o.value}` }, icon && hasPic(icon) ? pic(icon) : (tier ?? "None"));
		});
		const pick = (i: number) => this.set(u, choices[i].value, `${u.id}:${choices[i].value}`);
		buttons.forEach((b, i) => (b.onclick = () => pick(i)));
		const group = el("div", { class: "gems", role: "radiogroup", "aria-labelledby": id }, ...buttons);
		group.onkeydown = (e) => {
			const step = arrow(e);
			if (!step) return;
			e.preventDefault();
			pick((buttons.indexOf(e.target as HTMLButtonElement) + step[0] + step[1] + buttons.length) % buttons.length);
		};
		return el("div", { class: "row gem" }, el("span", { class: "name", id }, name), group);
	}

	// only takes the levels there are, so Fortune goes 0, 3, 4
	private stepper(key: string, name: string, values: number[], now: number, set: (v: number) => void): HTMLElement {
		const max = values.at(-1)!;
		const input = el("input", { type: "number", min: 0, max, value: now, inputmode: "numeric", "aria-label": `${name}, 0 to ${max}`, "data-k": key });
		const go = (v: number) => {
			input.value = String(v);
			if (v === now) return;
			now = v;
			set(v);
			this.s.changed();
			this.foot();
		};
		const move = (d: number) => go(values[Math.min(values.length - 1, Math.max(0, values.indexOf(now) + d))]);
		const near = (v: number) => values.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));
		input.onkeydown = (e) => {
			if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
			e.preventDefault();
			move(e.key === "ArrowUp" ? 1 : -1);
		};
		input.oninput = () => { if (input.value !== "" && values.includes(+input.value)) go(+input.value); };
		input.onchange = () => go(near(+input.value || 0));
		input.onfocus = () => input.select();
		const side = (text: string, d: number, label: string) => {
			const b = el("button", { type: "button", tabindex: -1, "aria-label": `${label} ${name}` }, text);
			b.onclick = () => move(d);
			return b;
		};
		return el("div", { class: "row" }, el("span", { class: "name" }, name), el("span", { class: "step" }, el("span", { class: "box" }, side("\u2212", -1, "Lower"), input, side("+", 1, "Raise")), el("span", { class: "of", "aria-hidden": "true" }, `/ ${max}`)));
	}

	private numbers(): HTMLElement {
		const { calc, setup } = this.s;
		const fiesta = el("select", { class: "field", "aria-label": "Mining Fiesta", "data-k": "fiesta" }, ...FIESTA.map((f) => el("option", { value: f.state }, f.name)));
		fiesta.value = this.s.state;
		fiesta.onchange = () => {
			this.s.state = fiesta.value as State;
			this.s.changed();
			this.draw("fiesta");
		};
		// what the gear says, also for a number that's typed over
		const own = () => calc.answer(asked(setup, this.s.state, this.s.sold, {})).numbers;
		const fields = NUMS.map(({ key, name }) => {
			let base = "";
			const input = el("input", { class: "field typed", type: "text", autocomplete: "off", "aria-label": name, "data-k": `num:${key}` });
			const back = el("button", { type: "button", class: "link" });
			const show = () => {
				back.hidden = setup.typed[key] === undefined;
				input.setAttribute("aria-invalid", String(!back.hidden && calc.read(key, setup.typed[key]) === null));
			};
			const isOwn = () => setup.typed[key] === undefined;
			const fill = (numbers: Record<string, number>) => {
				base = calc.show(key, numbers[key]);
				back.textContent = `Back to ${base}`;
				// never under someone's hands
				if (isOwn() && document.activeElement !== input) input.value = base;
			};
			input.value = setup.typed[key] ?? "";
			input.onblur = () => { if (isOwn()) input.value = base; };
			input.oninput = () => {
				const text = input.value.trim();
				if (text === base) delete setup.typed[key];
				else setup.typed[key] = text;
				show();
				this.s.changed();
			};
			// left empty = the gear's own again
			input.onchange = () => { if (!input.value.trim()) back.click(); };
			back.onclick = () => {
				delete setup.typed[key];
				input.value = base;
				show();
				this.s.changed();
				input.focus();
			};
			show();
			return { fill, row: el("div", { class: "row" }, el("span", { class: "name" }, name, back), input) };
		});
		this.refresh = () => {
			const now = own();
			fields.forEach((f) => f.fill(now));
		};
		this.refresh();
		return el("div", { class: "part" }, el("div", { class: "row" }, el("span", { class: "name" }, "Mining Fiesta"), fiesta), ...fields.map((f) => f.row));
	}

	private foot() {
		const gives = this.stats();
		const block = (title: string, where: "shaft" | "tunnel") => {
			const stats = statsIn(where, gives);
			return stats.length ? [el("p", { class: "fine" }, title), el("dl", { class: "stats" }, ...stats.map((s) => el("div", {}, el("dt", {}, s.name), el("dd", {}, s.value))))] : [];
		};
		this.box.querySelector(".foot")!.replaceChildren(...block("Gives, in a shaft", "shaft"), ...block("Gives, only in the tunnels", "tunnel"));
	}

	// in the sheet: on to the one before or after, without going back to the slots
	private nav(): HTMLElement {
		const go = (d: number, text: string) => {
			const to = ORDER[(ORDER.indexOf(this.shown) + d + ORDER.length) % ORDER.length];
			const b = el("button", { type: "button", "data-k": `nav:${d}` }, el("span", { class: "fine" }, text), wordOf(to));
			b.onclick = () => {
				this.shown = to;
				this.draw(`nav:${d}`);
				this.box.parentElement!.scrollTop = 0;
			};
			return b;
		};
		return el("div", { class: "sheet-only sheet-nav" }, go(-1, "Previous"), go(1, "Next"));
	}
}

// the right side: coins an hour, from how many Lapis corpses each gem is worth it, and the table
import type { Answer, Said, State } from "./index";
import { arrow, el } from "./dom";
import { coins, GEMS } from "./gear";

const SAYS: Record<Said, string> = { MINE: "Mine", CLOSE: "Your call", SKIP: "Skip" };
const LOOK: Record<Said, string> = { MINE: "is-mine", CLOSE: "is-close", SKIP: "is-skip" };
const WHEN: Record<State, string> = { NONE: "when you mine only the green shafts", COLE: "in a Mining Fiesta, when you mine only the green shafts", FLASK: "in a Mining Fiesta with a Flask, when you mine only the green shafts" };

export class AnswerView {
	private readonly codes: string[];
	private readonly cells: HTMLButtonElement[][];
	private picked = { gem: 2, lapis: 2 };
	private answer!: Answer;

	constructor(private readonly box: HTMLElement) {
		const rows = [...box.querySelectorAll<HTMLElement>("tr[data-gem]")];
		this.codes = rows.map((r) => r.dataset.gem!);
		this.cells = rows.map((r) => [...r.querySelectorAll("button")]);
		this.cells.forEach((row, gem) => row.forEach((b, lapis) => (b.onclick = () => this.pick(gem, lapis))));
		// one stop for Tab, the arrow keys move the picked cell
		box.querySelector("tbody")!.onkeydown = (e) => {
			const step = arrow(e);
			if (!step) return;
			e.preventDefault();
			const { gem, lapis } = this.picked;
			this.pick(Math.min(this.codes.length - 1, Math.max(0, gem + step[0])), Math.min(4, Math.max(0, lapis + step[1])));
			this.cells[this.picked.gem][this.picked.lapis].focus();
		};
	}

	draw(answer: Answer, state: State, whose: string) {
		this.answer = answer;
		this.box.querySelector("h2")!.textContent = whose;
		document.querySelectorAll("[data-coins]").forEach((e) => (e.textContent = coins(answer.green_only)));
		this.box.querySelector("[data-when]")!.textContent = WHEN[state];
		this.words(answer);
		this.codes.forEach((code, g) => answer.rows[code].gains.forEach((gain, l) => {
			const said = answer.rows[code].answers[l], b = this.cells[g][l];
			b.className = said;
			b.textContent = (gain < 0 ? "\u2212" : "") + coins(gain);
			b.setAttribute("aria-label", `${GEMS[code]}, ${l} Lapis: ${SAYS[said]}, ${coins(gain)} ${gain < 0 ? "less" : "more"} than leaving`);
		}));
		this.pick(this.picked.gem, this.picked.lapis);
	}

	private words(answer: Answer) {
		const from = new Map<number | null, string[]>();
		for (const code of this.codes) {
			const k = answer.rows[code].mine_from;
			from.set(k, [...(from.get(k) ?? []), GEMS[code]]);
		}
		const order = [...from].sort(([a], [b]) => (a ?? 9) - (b ?? 9));
		this.box.querySelector(".words")!.replaceChildren(...order.flatMap(([k, gems]) => [
			el("dt", { class: k === null ? "is-skip" : "is-mine" }, k === null ? "Never" : k ? `From ${k} Lapis` : "Always"), el("dd", {}, gems.join(", ")),
		]));
	}

	private pick(gem: number, lapis: number) {
		this.picked = { gem, lapis };
		const row = this.answer.rows[this.codes[gem]], said = row.answers[lapis], amount = coins(row.gains[lapis]);
		const why = { MINE: `Mining makes ${amount} more than leaving.`, SKIP: `Leaving makes ${amount} more than mining.`, CLOSE: `Mining makes ${amount} more, too little to matter.` };
		this.box.querySelector(".picked")!.replaceChildren(el("b", {}, `${GEMS[this.codes[gem]]} with ${lapis} Lapis ${lapis === 1 ? "corpse" : "corpses"}: `), el("span", { class: LOOK[said] }, `${SAYS[said]}.`), ` ${why[said]}`);
		this.cells.forEach((cells, g) => cells.forEach((b, l) => {
			const on = g === gem && l === lapis;
			b.setAttribute("aria-pressed", String(on));
			b.tabIndex = on ? 0 : -1;
		}));
	}
}

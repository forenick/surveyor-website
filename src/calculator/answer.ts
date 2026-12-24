// the right side: coins an hour, from how many Lapis corpses each gem is worth it, and the table
import type { Answer, Said, State } from "./index";
import { el } from "./dom";
import { coins, GEMS, signed, worthFrom } from "./gear";

const SAYS: Record<Said, string> = { MINE: "Mine", CLOSE: "Your call", SKIP: "Skip" };
const WHEN: Record<State, string> = { NONE: "when you mine only the green shafts", COLE: "in a Mining Fiesta, when you mine only the green shafts", FLASK: "in a Mining Fiesta with a Flask, when you mine only the green shafts" };

export function drawAnswer(box: HTMLElement, answer: Answer, state: State, whose: string) {
	box.querySelector("h2")!.textContent = whose;
	document.querySelectorAll("[data-coins]").forEach((e) => (e.textContent = coins(answer.green_only)));
	box.querySelector("[data-when]")!.textContent = WHEN[state];
	box.querySelector(".words")!.replaceChildren(...worthFrom(answer).flatMap(({ from, never, gems }) => [el("dt", { class: never ? "is-skip" : "is-mine" }, from), el("dd", {}, gems)]));
	box.querySelectorAll<HTMLElement>("tr[data-gem]").forEach((row) => {
		const code = row.dataset.gem!, { gains, answers } = answer.rows[code];
		row.querySelectorAll("td").forEach((cell, lapis) => {
			const gain = gains[lapis], said = SAYS[answers[lapis]];
			cell.className = answers[lapis];
			cell.title = `${said}: ${GEMS[code]} with ${lapis} Lapis ${lapis === 1 ? "corpse" : "corpses"} makes ${coins(gain)} ${gain < 0 ? "less" : "more"} than leaving`;
			cell.replaceChildren(signed(gain), el("span", { class: "sr-only" }, ` ${said}`));
		});
	});
}

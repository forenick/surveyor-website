import calculator from "@/data/calculator.json";

export type State = "MINE" | "CLOSE" | "SKIP";
export interface Cell {
	state: State;
	gain: string;
}

/** the day of the Bazaar prices in the pictures and the numbers */
export const pricesDay = calculator.pricesDay;
export const rows = calculator.rows as { name: string; mineFrom: string; cells: Cell[] }[];
export const START = { gem: rows.findIndex((r) => r.name === "Amber"), lapis: 3 };

/** the words the mod uses */
export const VERDICT = { MINE: "Mine", CLOSE: "Your call", SKIP: "Skip" };
export const VERDICT_CLASS = { MINE: "is-mine", CLOSE: "is-close", SKIP: "is-skip" };

/** the Calculator's gem colours, a bit lighter where they were hard to read */
export const GEM_COLOR: Record<string, string> = {
	Jasper: "#f27be3", Onyx: "#aeb6bb", Peridot: "#6cc46f", Citrine: "#e3a24b", Aquamarine: "#4cc9cf", Topaz: "#f6e65e",
	Amber: "#f5a32f", Sapphire: "#8fa6ff", Amethyst: "#c98af0", Jade: "#7be36a", Opal: "#f2f6f8", Ruby: "#ff7468",
};

export const article = (gem: string) => (/^[AEIOU]/.test(gem) ? "An" : "A");
export const corpses = (n: number) => `${n} Lapis ${n === 1 ? "corpse" : "corpses"}`;

export function why({ state, gain }: Cell) {
	const coins = gain.replace(/^[+-]/, "");
	if (state === "MINE") return `You make ${coins} more than if you leave and spawn a new one.`;
	if (state === "SKIP") return `You make ${coins} more if you leave and spawn a new one.`;
	return `${gain.startsWith("+") ? "Mining" : "Leaving"} makes you ${coins} more. That's within ${calculator.yellowUpTo}, so it barely matters.`;
}

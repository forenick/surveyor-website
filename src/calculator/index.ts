// the Calculator's maths: model.js is the mod's own code, compiled. it's big, so it loads when a page asks for it
export type State = "NONE" | "COLE" | "FLASK";
export type Said = "MINE" | "CLOSE" | "SKIP";

export interface Asked {
	// an upgrade's place in its list of tiers, or the name of another reforge. not in here = not owned
	upgrades: Record<string, number | string>;
	perks: Record<string, number>;
	state: State;
	// coins you get for one, by Hypixel's id. a missing one counts at the price in sets.json
	sold: Record<string, number>;
	// what the player filled in himself, by the number's key
	typed: Record<string, number>;
}

export interface Answer {
	// coins per hour
	green_only: number;
	skip_all: number;
	// by gem, then by Lapis corpses from 0. mine_from null = never
	rows: Record<string, { mine_from: number | null; gains: number[]; answers: Said[] }>;
	numbers: Record<string, number>;
	gives: Record<string, number>;
}

export interface Calculator {
	answer(asked: Asked): Answer;
	// "1.5M" or "2:00" as the mod reads it, null when it can't
	read(number: string, text: string): number | null;
	show(number: string, value: number): string;
}

let started: Promise<Calculator> | undefined;

export function calculator(): Promise<Calculator> {
	return (started ??= start());
}

async function start(): Promise<Calculator> {
	const [model, upgrades, sets] = await Promise.all([import("./model.js"), import("./upgrades.json?raw"), import("./sets.json?raw")]);
	model.load(upgrades.default, sets.default);
	return {
		answer: (asked) => JSON.parse(model.answer(JSON.stringify(asked))),
		read: (number, text) => {
			const value = model.read(number, text);
			return Number.isNaN(value) ? null : value;
		},
		show: model.show,
	};
}

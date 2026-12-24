import type { GearData } from "./gear";

export type State = "NONE" | "COLE" | "FLASK";
export type Said = "MINE" | "CLOSE" | "SKIP";

export interface Asked {
	// an index in its tiers, or the name of another reforge. missing = not owned
	upgrades: Record<string, number | string>;
	perks: Record<string, number>;
	state: State;
	// by Hypixel's id. a missing one counts at the price in sets.json
	sold: Record<string, number>;
	typed: Record<string, number>;
}

export interface Answer {
	// coins per hour
	green_only: number;
	skip_all: number;
	// gains and answers go by Lapis corpses from 0. mine_from null = never
	rows: Record<string, { mine_from: number | null; gains: number[]; answers: Said[] }>;
	numbers: Record<string, number>;
	gives: Record<string, number>;
}

export interface SetData {
	id: string;
	name: string;
	upgrades: Record<string, number | string>;
	perks: Record<string, number>;
}

export interface Calculator {
	data: GearData;
	sets: SetData[];
	// the day the prices in sets.json are from
	pricesOf: string;
	answer(asked: Asked): Answer;
	// perks left out
	gives(asked: Asked, ids: string[]): Record<string, number>;
	// from the highest Bazaar buy orders to what a player gets for one
	sold(bazaar: Record<string, number>): Record<string, number>;
	// "1.5M" or "2:00" as the mod reads it, null when it can't
	read(number: string, text: string): number | null;
	show(number: string, value: number): string;
}

let started: Promise<Calculator> | undefined;

export function calculator(): Promise<Calculator> {
	return (started ??= start());
}

// model.js is the mod's own code, compiled. it's big, so it loads when a page asks for it
async function start(): Promise<Calculator> {
	const [model, upgrades, sets] = await Promise.all([import("./model.js"), import("./upgrades.json?raw"), import("./sets.json?raw")]);
	model.load(upgrades.default, sets.default);
	const { sets: list, built } = JSON.parse(sets.default);
	return {
		data: JSON.parse(upgrades.default),
		sets: list,
		pricesOf: built,
		gives: (asked, ids) => JSON.parse(model.gives(JSON.stringify(asked), ids)),
		sold: (bazaar) => JSON.parse(model.sold(JSON.stringify(bazaar))),
		answer: (asked) => JSON.parse(model.answer(JSON.stringify(asked))),
		read: (number, text) => {
			const value = model.read(number, text);
			return Number.isNaN(value) ? null : value;
		},
		show: model.show,
	};
}

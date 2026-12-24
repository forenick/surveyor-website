import fs from "node:fs";
import { answer, load } from "../src/calculator/model.js";

const read = (file) => fs.readFileSync(new URL(`../src/calculator/${file}`, import.meta.url), "utf8");
// the cases hold 10 digits
const SAME = 1e-9;
const [upgrades, sets] = [read("upgrades.json"), read("sets.json")];
const { cases, ...stamps } = JSON.parse(read("cases.json"));
const problems = [];

if (stamps.sets_built !== JSON.parse(sets).built) problems.push(`the cases are for the sets of ${stamps.sets_built}`);
if (stamps.upgrades_built !== JSON.parse(upgrades).built) problems.push(`the cases are for the upgrades of ${stamps.upgrades_built}`);

let compared = 0;
function compare(where, mod, site) {
	if (mod && typeof mod === "object") {
		for (const key of new Set([...Object.keys(mod), ...Object.keys(site ?? {})])) compare(`${where} ${key}`, mod[key], site?.[key]);
		return;
	}
	compared++;
	const same = typeof mod === "number" && typeof site === "number" ? Math.abs(mod - site) <= SAME * Math.abs(mod) : mod === site;
	if (!same) problems.push(`${where}: the mod says ${mod}, the site ${site}`);
}

// everyone can read this file, and the mod's one says where each number comes from
const notes = upgrades.match(/"(_readme|why|sources|note|assumed|left_out|perks_left_out)":/g);
if (notes) problems.push(`upgrades.json still has the mod's notes: ${[...new Set(notes)].join(" ")}`);

load(upgrades, sets);
const byId = Object.fromEntries(JSON.parse(sets).sets.map((set) => [set.id, set]));
for (const c of cases) {
	const set = byId[c.from];
	const owned = Object.entries({ ...set.upgrades, ...c.upgrades }).filter(([, tier]) => tier !== -1);
	const asked = { upgrades: Object.fromEntries(owned), perks: { ...set.perks, ...c.perks }, state: c.state, sold: c.sold, typed: c.typed };
	compare(c.name, c.answer, JSON.parse(answer(JSON.stringify(asked))));
}

if (cases.length < 500) problems.push(`only ${cases.length} cases`);
if (problems.length) {
	console.error(problems.slice(0, 20).join("\n"));
	console.error(`${problems.length} differences with the mod. Build the calculator again, see README`);
	process.exit(1);
}
console.log(`calculator: ${cases.length} cases, ${compared} values, the same as the mod`);

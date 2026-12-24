// what a player can pick, from the mod's upgrade data. nothing here knows about the page
import type { Answer, Asked, State } from "./index";

interface Tier {
	name: string;
	items?: string[];
	is?: string;
	reforges?: Record<string, unknown>;
}
export interface Upgrade {
	id: string;
	name: string;
	group: string;
	on: { items?: string[]; pet?: { type: string }; level?: string; slot?: string; second?: boolean; main?: string };
	tiers: Tier[];
	replaces?: { name: string; is: string }[];
}
export interface Perk {
	id: string;
	name: string;
	max: number;
}
export interface GearData {
	upgrades: Upgrade[];
	perks: Perk[];
}
// a number is a place in the upgrade's list of tiers, a word another reforge or omelette in its place
export type Pick = number | string | undefined;
export interface Option {
	value: number | string;
	name: string;
	icon?: string;
}
export interface Setup {
	upgrades: Record<string, number | string>;
	perks: Record<string, number>;
	// as the player typed them, by the number's key
	typed: Record<string, string>;
}

export const GEMS: Record<string, string> = {
	JASP: "Jasper", ONYX: "Onyx", PERI: "Peridot", CITR: "Citrine", AQUA: "Aquamarine", TOPA: "Topaz",
	AMBE: "Amber", SAPP: "Sapphire", AMET: "Amethyst", JADE: "Jade", OPAL: "Opal", RUBY: "Ruby",
};
export const gemIcon = (gem: string, tier = "FINE") => `${tier}_${gem}_GEM`.toUpperCase();

export interface Slot {
	word: string;
	id: string;
	// groups or single upgrades that go on it
	more: string[];
}
const slot = (word: string, id: string, ...more: string[]): Slot => ({ word, id, more });
// the grid fills by column
export const SLOTS: Slot[] = [
	slot("Drill", "drill_base", "Drill"), slot("Engine", "drill_engine"), slot("Fuel tank", "ability_fuel_tank"), slot("Deployable", "wisp"),
	slot("Helmet", "divan_helmet", "Divan's Helmet"), slot("Chestplate", "divan_chestplate", "Divan's Chestplate"), slot("Leggings", "divan_leggings", "Divan's Leggings"), slot("Boots", "divan_boots", "Divan's Boots"),
	slot("Necklace", "pendant_base", "Necklace"), slot("Cloak", "cloak_base", "Cloak"), slot("Belt", "belt_base", "Belt"), slot("Gloves", "handwarmers_base", "Gloves"),
	slot("Scatha", "scatha_pet", "scatha_pet_item"), slot("Golem", "glacite_golem_pet", "glacite_golem_claw"), slot("Mammoth", "mammoth_pet"), slot("Relic", "relic_of_power", "Power Accessory"),
];
const SLOT_IDS = new Set(SLOTS.map((s) => s.id));

// what isn't one item. each inner list of groups is a part of its own
export const LISTS: { name: string; groups: string[][] }[] = [
	{ name: "Accessories", groups: [["Accessory"]] },
	{ name: "Shards", groups: [["Attribute"]] },
	{ name: "Shops and food", groups: [["Ice Essence Shop", "Diamond Essence Shop", "Gold Essence Shop", "Fossil Essence Shop"], ["Consumable"]] },
	{ name: "Heart of the Mountain", groups: [] },
	{ name: "Your numbers", groups: [] },
];
export const PERKS = "Heart of the Mountain", NUMBERS = "Your numbers";

// names and texts are the mod's own
export const NUMS: { key: string; name: string; text: string }[] = [
	{ key: "spawn", name: "Average spawn", text: "Average mining time per shaft you spawn" },
	{ key: "coins_per_spawn", name: "Coins per spawn", text: "Coins you mine in the tunnels while spawning a shaft" },
	{ key: "not_mining", name: "Time per skip", text: "What a skipped shaft costs on top of the spawn: going in, looking around and back to your spot" },
	{ key: "back_mined", name: "Back after mining", text: "Time from leaving a shaft you mined until you mine in the tunnels again" },
	{ key: "efficiency", name: "Efficiency", text: "Blocks you break against nonstop mining, from your first gem block" },
	{ key: "setup", name: "Setup", text: "Time in a shaft before your first gem block: corpses, mobs, getting ready" },
	{ key: "lapis_loot", name: "Lapis corpse loot", text: "What a Lapis corpse's loot sells for, Pristine not counted" },
	{ key: "other", name: "Other drops a minute", text: "Coins a minute in a shaft from everything but gems" },
];
export const FIESTA: { state: State; name: string }[] = [{ state: "NONE", name: "Off" }, { state: "COLE", name: "On" }, { state: "FLASK", name: "On, with a Flask" }];

// shafting is endgame: no drill under the DR-X655, only Divan's armor, no Mithril equipment, only a Legendary Golem
const offered = (u: Upgrade, t: Tier, i: number) =>
	u.id === "drill_base" ? i >= u.tiers.findIndex((x) => x.items?.includes("TITANIUM_DRILL_4"))
	: u.group === "Armor" ? i === u.tiers.length - 1
	: u.group === "Equipment" ? !t.name.startsWith("Mithril")
	: u.id === "glacite_golem_pet" ? t.name.endsWith("(Legendary)")
	: true;
// what else can sit in an upgrade's place
const OTHERS: Record<string, string[]> = { drill_lustrous: ["glacial"], drill_blue_cheese: ["goblin_omelette_sunny_side"] };
// a row's name where the data's would repeat what its control says
const NAMES: Record<string, string> = {
	glossy_mineral_talisman: "Mineral Talisman", haste_artifact: "Haste", titanium_relic: "Titanium", organ_donor: "Organ Donor", scatha_pet_item: "Pet item",
	drill_lustrous: "Reforge", drill_blue_cheese: "Omelette", drill_jade_3: "Topaz",
};

// all 12 gems Perfect make the Relic a rarity higher. the mod's data only has the three that give mining stats
const OTHER_GEMS: Upgrade = { id: "relic_other_gems", name: "Other 9 gems Perfect", group: "Power Accessory", on: { items: ["POWER_RELIC"] }, tiers: [{ name: "Other 9 gems Perfect" }] };

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
export const GEM_TIER = /^(Rough|Flawed|Fine|Flawless|Perfect) (\w+)$/;
const KINDS = ["Pick", "Gems", "Have", "Level"] as const;
export type Kind = (typeof KINDS)[number];

// the part of each name the others don't share: "Polarvoid Books IV" is "IV", "Haste Ring" is "Ring"
export function labels(options: Option[]): string[] {
	const names = options.map((o) => o.name.split(" "));
	let a = 0, b = 0;
	while (names.every((n) => n.length > a + 1 && n[a] === names[0][a])) a++;
	while (names.every((n) => n.length - b - 1 > a && n.at(-1 - b) === names[0].at(-1 - b))) b++;
	return names.map((n) => n.slice(a, n.length - b).join(" ").replace(/[()]/g, ""));
}

export class Gear {
	readonly upgrades: Upgrade[];
	readonly perks: Perk[];
	private readonly byId: Map<string, Upgrade>;
	private readonly options = new Map<Upgrade, Option[]>();

	constructor(data: GearData) {
		this.upgrades = [...data.upgrades, OTHER_GEMS];
		this.perks = data.perks;
		this.byId = new Map(this.upgrades.map((u) => [u.id, u]));
		for (const u of this.upgrades) {
			const tiers = u.tiers.map((t, i) => ({ t, i })).filter(({ t, i }) => offered(u, t, i));
			const others = (u.replaces ?? []).filter((r) => OTHERS[u.id]?.includes(r.is));
			this.options.set(u, [
				...tiers.map(({ t, i }) => ({ value: i, name: t.name, icon: u.group === "Pet" ? `PET_${u.on.pet?.type}` : t.items?.[0] })),
				...others.map((r) => ({ value: r.is, name: r.name })),
			]);
		}
	}

	get(id: string): Upgrade {
		return this.byId.get(id)!;
	}

	optionsOf(u: Upgrade): Option[] {
		return this.options.get(u)!;
	}

	// for a save: names, a tier's place in the list moves when the game gets a new one
	named(setup: Setup): Setup {
		const upgrades = Object.entries(setup.upgrades).map(([id, pick]) => [id, this.optionAt(this.get(id), pick)!.name]);
		return { ...setup, upgrades: Object.fromEntries(upgrades) };
	}

	optionAt(u: Upgrade, pick: Pick): Option | undefined {
		return this.optionsOf(u).find((o) => o.value === pick);
	}

	kind(u: Upgrade): Kind {
		const options = this.optionsOf(u);
		if (options.every((o) => GEM_TIER.test(o.name))) return "Gems";
		if (options.length === 1) return "Have";
		return labels(options).every((x) => ROMAN.includes(x)) ? "Level" : "Pick";
	}

	// the levels an upgrade has: Fortune has no I or II
	levels(u: Upgrade): number[] {
		return labels(this.optionsOf(u)).map((x) => ROMAN.indexOf(x) + 1);
	}

	inGroup(group: string): Upgrade[] {
		return this.upgrades.filter((u) => u.group === group && !SLOT_IDS.has(u.id) && u.id !== "drill_sunny_lustrous");
	}

	// what goes on the item in a slot, only what the picked item takes
	rowsOf(s: Slot, setup: Setup): Upgrade[] {
		const base = this.get(s.id);
		const shown = this.optionAt(base, setup.upgrades[s.id]) ?? this.optionsOf(base).at(-1)!;
		const item = base.tiers[shown.value as number];
		return s.more.flatMap((m) => (this.byId.has(m) ? [this.get(m)] : this.inGroup(m))).filter((u) => this.fits(u, item, setup));
	}

	private fits(u: Upgrade, item: Tier, setup: Setup): boolean {
		if (u.on.second && u.on.main !== this.reforge(setup)) return false;
		if (!u.on.items || item.items?.some((i) => u.on.items!.includes(i))) return true;
		// a Titanium piece keeps its own Blazing numbers
		return !!item.reforges?.blazing && (u.tiers[0].is === "blazing" || u.on.level === "rarity_upgrades");
	}

	private reforge(setup: Setup): string | undefined {
		const pick = setup.upgrades.drill_lustrous;
		return typeof pick === "number" ? this.get("drill_lustrous").tiers[pick].is : pick;
	}

	// by kind, so a list never goes from a dropdown to a switch and back
	parts(ups: Upgrade[]): Upgrade[][] {
		return KINDS.map((k) => ups.filter((u) => this.kind(u) === k)).filter((p) => p.length);
	}

	rowName(u: Upgrade, around: Upgrade[]): string {
		if (NAMES[u.id]) return NAMES[u.id];
		if (this.kind(u) === "Have") return this.optionsOf(u)[0].name;
		if (this.kind(u) !== "Gems") return u.name.replace(/ \((\w+) shard\)/, " ($1)");
		// "Amber Slot 0" is "Amber 1", or "Amber" when the item has one
		const gem = u.name.split(" ")[0];
		const same = around.filter((x) => x.name.startsWith(`${gem} Slot`));
		return same.length > 1 ? `${gem} ${same.indexOf(u) + 1}` : gem;
	}

	// drops what this version of the data doesn't have, so an old save never breaks the page
	clean(saved: Partial<Setup> | undefined): Setup {
		const upgrades = Object.entries(saved?.upgrades ?? {}).flatMap(([id, pick]) => {
			const u = this.byId.get(id), option = u && this.optionsOf(u).find((o) => o.value === pick || o.name === pick);
			return option ? [[id, option.value]] : [];
		});
		const perks = this.perks.map((p) => [p.id, Math.min(p.max, Math.max(0, Math.round(Number(saved?.perks?.[p.id]) || 0)))]);
		const typed = Object.entries(saved?.typed ?? {}).filter(([key, text]) => typeof text === "string" && NUMS.some((n) => n.key === key));
		const setup: Setup = { upgrades: Object.fromEntries(upgrades), perks: Object.fromEntries(perks), typed: Object.fromEntries(typed) };
		// there's no shafting without a drill, and the page has no way to pick one back
		setup.upgrades.drill_base ??= this.optionsOf(this.get("drill_base"))[0].value;
		return setup;
	}
}

export const asked = (setup: Setup, state: State, sold: Record<string, number>, typed: Record<string, number>): Asked => ({ upgrades: setup.upgrades, perks: setup.perks, state, sold, typed });

// what a player reads as his stats. "in" = where they count: a shaft, or the tunnels only
const STATS: [string, string][] = [
	["mining_speed", "Mining Speed"], ["mining_fortune", "Mining Fortune"], ["gemstone_fortune", "Gemstone Fortune"], ["pristine", "Pristine"], ["cold_resistance", "Cold Resistance"],
	["gemstone_spread", "Gemstone Spread"], ["gem_speed", "Mining Speed on gems"], ["cooldown_reduction", "Ability cooldown"], ["shaft_chance", "Shaft chance"], ["extra_corpse_chance", "Extra corpse chance"],
];
const round = (v: number) => Math.round(v * 10) / 10;
const PERCENT = ["cooldown_reduction", "shaft_chance", "extra_corpse_chance"];
const written = (key: string, v: number) => (key === "cooldown_reduction" ? "\u2212" : "") + round(v).toLocaleString("en-US") + (PERCENT.includes(key) ? "%" : "");

export type Stat = { name: string; value: string };
export function statsIn(where: "shaft" | "tunnel", gives: Record<string, number>): Stat[] {
	return STATS.map(([key, name]) => ({ key, name, v: (gives[`${where}:${key}`] ?? 0) + (where === "shaft" ? (gives[key] ?? 0) : 0) }))
		.filter(({ v }) => round(v)).map(({ key, name, v }) => ({ name, value: written(key, v) }));
}
// the five a player knows from the game's own stats, also when they're 0
export const mainStats = (gives: Record<string, number>): Stat[] =>
	STATS.slice(0, 5).map(([key, name]) => ({ name, value: written(key, (gives[key] ?? 0) + (gives[`shaft:${key}`] ?? 0)) }));

export const coins = (v: number) => (Math.abs(v) >= 950_000 ? `${(Math.abs(v) / 1e6).toFixed(1)}M` : `${Math.round(Math.abs(v) / 1000)}k`);
export const signed = (v: number) => (v < 0 ? "\u2212" : "") + coins(v);

// the table in words: which gems are worth mining, by the number of Lapis corpses that takes
export function worthFrom(answer: Answer): { from: string; never: boolean; gems: string }[] {
	const groups = new Map<number, string[]>();
	for (const [code, row] of Object.entries(answer.rows)) {
		const k = row.mine_from ?? 9;
		groups.set(k, [...(groups.get(k) ?? []), GEMS[code]]);
	}
	return [...groups].sort(([a], [b]) => a - b).map(([k, gems]) => ({ from: k === 9 ? "Never" : k ? `From ${k} Lapis` : "Always", never: k === 9, gems: gems.join(", ") }));
}

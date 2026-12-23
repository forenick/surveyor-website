// cuts the docs' and front page's pictures out of the mod's own screenshots, without loss, so the pixel text stays sharp
// run: node tools/pictures.mjs <folder with the front page's pngs> <folder with a full screenshot run of the release> <screenshot of the HUD editor in a shaft>
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const [front, run, editor] = process.argv.slice(2);
const shots = fs.readdirSync(run);
const save = (img, out) => img.webp({ lossless: true, effort: 6 }).toFile(`src/assets/${out}.webp`);

const FRONT = { "a-calc": "mod/calculator", "a-journal": "mod/journal", "b-prog": "mod/progression", "p-calc": "mod/calculator-small", "p-journal": "mod/session",
	"p-prog": "mod/upgrade", "hud-shaft": "mod/hud-shaft", "hud-money": "mod/hud-money", "hud-spawn": "mod/hud-spawn", "hud-consumables": "mod/hud-consumables" };
for (const [from, to] of Object.entries(FRONT)) await save(sharp(path.join(front, from + ".png")), to);

// name in the run at GUI scale 2, then left, top, width, height
const DOCS = {
	"shaft": ["session-shaft", 1450, 150, 446, 670],
	"card": ["card", 364, 196, 1190, 608],
	"cell": ["guide-picked", 1378, 145, 512, 575],
	"numbers": ["guide-numbers", 22, 145, 760, 366],
	"past": ["guide-past", 22, 145, 1040, 150],
	"menus": ["progression-menus", 14, 84, 712, 38],
	"box": ["hud-edit-box", 1354, 8, 548, 532],
	"add-line": ["hud-add-line", 1354, 8, 552, 502],
	"checks": ["settings-dev", 280, 86, 760, 146],
};
for (const [out, [name, left, top, width, height]] of Object.entries(DOCS)) {
	const file = shots.find((f) => f.replace(/^\d+_/, "") === `${name}-scale2.png`);
	if (!file) throw new Error(`no ${name} in ${run}`);
	await save(sharp(path.join(run, file)).extract({ left, top, width, height }), `docs/${out}`);
}
await save(sharp(editor).extract({ left: 374, top: 264, width: 490, height: 236 }), "docs/entry-title");

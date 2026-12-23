// cuts the docs' and front page's pictures out of the mod's own screenshots, without loss, so the pixel text stays sharp
// run: node tools/pictures.mjs <folder of the website run> <folder of a full screenshot run of the release> [<screenshot of the HUD editor in a shaft>]
// everything with coins in it comes from the website run, so one gem has one price on every page. it writes calculator.json too
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const [web, full, editor] = process.argv.slice(2);
const save = (img, out) => img.webp({ lossless: true, effort: 6 }).toFile(`src/assets/${out}.webp`);

// name in the run, then left, top, width, height. a picture ends on a whole row and has the window's own edge or the same room on every side
const cut = async (folder, list) => {
	const shots = fs.readdirSync(folder);
	for (const [out, [name, left, top, width, height]] of Object.entries(list)) {
		const file = shots.find((f) => f.replace(/^\d+_/, "") === `${name}.png`);
		if (!file) throw new Error(`no ${name} in ${folder}`);
		await save(sharp(path.join(folder, file)).extract({ left, top, width, height }), out);
	}
};
await cut(web, {
	"mod/journal": ["ac672-journal", 16, 82, 1200, 574],
	"mod/session": ["ac-session", 848, 137, 368, 356],
	"mod/upgrade": ["ac808-progression", 872, 136, 344, 376],
	"mod/calculator": ["ac-guide", 16, 82, 1200, 686],
	"mod/progression": ["ac808-progression", 16, 82, 1200, 710],
	"docs/calculator": ["n792-guide", 16, 137, 760, 431],
	"docs/cell": ["n792-guide-picked", 420, 137, 356, 324],
	"docs/numbers": ["n792-tab-numbers", 16, 137, 760, 376],
	"docs/past": ["n792-tab-past", 16, 137, 760, 150],
	"docs/card": ["card-scale2", 364, 196, 1190, 608],
});
await cut(full, {
	"docs/shaft": ["session-shaft-scale2", 1444, 136, 460, 680],
	"docs/menus": ["progression-menus-scale2", 14, 84, 712, 38],
	"docs/box": ["hud-edit-box-scale2", 1352, 8, 560, 544],
	"docs/add-line": ["hud-add-line-scale2", 1352, 8, 560, 502],
	"docs/checks": ["settings-dev-scale2", 272, 80, 760, 116],
});
if (editor) await save(sharp(editor).extract({ left: 374, top: 264, width: 490, height: 236 }), "docs/entry-title");

const { bazaarAt, yellowUpTo, rows } = JSON.parse(fs.readFileSync(path.join(web, "ac-numbers.json"), "utf8"));
const pricesDay = new Date(bazaarAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
const calculator = { pricesDay, yellowUpTo, rows: rows.map((r) => ({ name: r.name, mineFrom: r.mineFrom, cells: r.cells.map(({ state, gain }) => ({ state, gain })) })) };
fs.writeFileSync("src/data/calculator.json", JSON.stringify(calculator, null, "\t") + "\n");

const jade = rows.find((r) => r.name === "Jade").cells[2], page = fs.readFileSync("src/content/docs/calculator.mdx", "utf8");
for (const amount of [jade.gems, jade.other, jade.leaving, jade.gain]) if (!page.includes(amount)) console.log(`calculator.mdx tells about Jade with 2 Lapis and doesn't have ${amount}`);

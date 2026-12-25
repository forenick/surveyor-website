// run: node tools/pictures.mjs <folder with the shots of site.scene>
// every picture comes from one shoot, so one gem has one price on every page
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const [folder] = process.argv.slice(2);
const shots = fs.readdirSync(folder);
const file = (name) => {
	const found = shots.filter((f) => f.replace(/^\d+_/, "") === `${name}.png`);
	if (found.length !== 1) throw new Error(`${found.length} pictures called ${name} in ${folder}`);
	return path.join(folder, found[0]);
};
const without = async (from, first, last) => {
	const { width, height } = await sharp(from).metadata();
	const part = (top, rows) => sharp(from).removeAlpha().extract({ left: 0, top, width, height: rows }).toBuffer();
	const parts = [{ input: await part(0, first), left: 0, top: 0 }, { input: await part(last, height - last), left: 0, top: first }];
	return sharp({ create: { width, height: first + height - last, channels: 3, background: "#000" } }).composite(parts);
};
const save = (img, out) => img.webp({ lossless: true, effort: 6 }).toFile(`src/assets/${out}.webp`);

// name of the shot, then left, top, width and height when only a part of it is used,
// or the first and last row of the empty part to take out of a short page's panel
const PICTURES = {
	"mod/journal": ["n-sessions"],
	"mod/calculator": ["n-calc-jade"],
	"mod/upgrades": ["n-up-prismatic"],
	"docs/sessions": ["sm-sessions"],
	"docs/session": ["h620-session-dec2", 346, 604],
	"docs/review": ["h620-session-details-dec2"],
	"docs/shaft": ["h480-shaft-nov15"],
	"docs/stats": ["h620-stats", 522, 604],
	"docs/calculator": ["sm-calc"],
	"docs/cell": ["h620-calc-jade-details", 286, 556],
	"docs/numbers": ["sm-numbers"],
	"docs/past": ["h620-past", 236, 604],
	"docs/upgrades": ["sm-up-prismatic", 552, 604],
	"docs/upgrade": ["h480-up-details"],
	"docs/menus": ["h480-up-menus"],
	"docs/checks": ["h620-settings-bug-reports"],
	"docs/box": ["dark-hud-box", 1244, 8, 468, 528],
	"docs/add-line": ["dark-hud-add-line", 1244, 8, 468, 648],
	"docs/entry-title": ["dark-hud-title", 620, 400, 480, 236],
	"docs/card": ["card-scale2", 364, 196, 1190, 608],
};
for (const [out, [name, left, top, width, height]] of Object.entries(PICTURES)) {
	const img = sharp(file(name)).removeAlpha();
	if (width) await save(img.extract({ left, top, width, height }), out);
	else if (top) await save(await without(file(name), left, top), out);
	else await save(img, out);
}

// each HUD box was shot on black and on white: the difference is how much shines through
const boxes = JSON.parse(fs.readFileSync(path.join(folder, "hud-black.json"), "utf8"));
const raw = (name) => sharp(file(name)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const [black, white] = [await raw("hud-black"), await raw("hud-white")];
for (const [out, id] of Object.entries({ "hud-shaft": "shaft", "hud-money": "money", "hud-spawn": "spawn", "hud-consumables": "consumables" })) {
	const { x, y, w, h } = boxes.find((b) => b.id === id);
	const pixels = Buffer.alloc(w * h * 4);
	for (let row = 0; row < h; row++) for (let col = 0; col < w; col++) {
		const from = ((y + row) * black.info.width + x + col) * 3, to = (row * w + col) * 4;
		const alpha = 255 - Math.max(...[0, 1, 2].map((c) => white.data[from + c] - black.data[from + c]));
		for (let c = 0; c < 3; c++) pixels[to + c] = alpha ? Math.min(255, Math.round((black.data[from + c] * 255) / alpha)) : 0;
		pixels[to + 3] = alpha;
	}
	await save(sharp(pixels, { raw: { width: w, height: h, channels: 4 } }), `mod/${out}`);
}

const { bazaarAt, yellowUpTo, rows } = JSON.parse(fs.readFileSync(path.join(folder, "n-numbers.json"), "utf8"));
const pricesDay = new Date(bazaarAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
const calculator = { pricesDay, yellowUpTo, rows: rows.map((r) => ({ name: r.name, mineFrom: r.mineFrom, cells: r.cells.map(({ state, gain }) => ({ state, gain })) })) };
fs.writeFileSync("src/data/calculator.json", JSON.stringify(calculator, null, "\t") + "\n");

const jade = rows.find((r) => r.name === "Jade").cells[2], page = fs.readFileSync("src/content/docs/calculator.mdx", "utf8");
for (const amount of [jade.gems, jade.other, jade.leaving, jade.gain]) if (!page.includes(amount)) console.log(`calculator.mdx tells about Jade with 2 Lapis and doesn't have ${amount}`);

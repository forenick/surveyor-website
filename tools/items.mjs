// puts the item pictures in one file, src/assets/items.webp, and where each one is in src/calculator/items.json
// run: node tools/items.mjs <icons.json>, a list of { kind: "flat", png } or { kind: "head", skin } by item id, in base64
import fs from "node:fs";
import sharp from "sharp";

// twice the size the page shows, and a whole multiple of the game's 16 pixels
const CELL = 96, ACROSS = 8;
const icons = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));

const pixels = async (base64) => sharp(Buffer.from(base64, "base64")).ensureAlpha().raw().toBuffer({ resolveWithObject: true });

async function flat(png) {
	const { data, info } = await pixels(png);
	const out = Buffer.alloc(CELL * CELL * 4), size = CELL / info.width;
	for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) data.copy(out, (y * CELL + x) * 4, (Math.floor(y / size) * info.width + Math.floor(x / size)) * 4, (Math.floor(y / size) * info.width + Math.floor(x / size)) * 4 + 4);
	return out;
}

// a head as the game draws it in a slot: turned 45 degrees and seen from 30 above. every point of the picture asks each face what's there
async function head(skin) {
	const { data, info } = await pixels(skin);
	const side = CELL * 0.56, FINE = 4;
	const [cy, sy, cx, sx] = [Math.cos(Math.PI / 4), Math.sin(Math.PI / 4), Math.cos(Math.PI / 6), Math.sin(Math.PI / 6)];
	// where a point of the cube ends up: turned left, then tipped to you
	const at = ([x, y, z]) => { const [a, b] = [x * cy - z * sy, x * sy + z * cy]; return [a, y * cx + b * sx]; };
	// face: its middle, right and down, the skin's corner and how light it is
	const faces = [
		{ mid: [0, 0, 0.5], right: [1, 0, 0], down: [0, 1, 0], u: 8, v: 8, light: 0.92 },
		{ mid: [0.5, 0, 0], right: [0, 0, -1], down: [0, 1, 0], u: 16, v: 8, light: 0.72 },
		{ mid: [0, -0.5, 0], right: [1, 0, 0], down: [0, 0, 1], u: 8, v: 0, light: 1 },
	].map((f) => ({ ...f, m: at(f.mid), r: at(f.right), d: at(f.down) }));
	const colour = (u, v) => {
		const [base, hat] = [data.subarray((v * info.width + u) * 4), data.subarray((v * info.width + u + 32) * 4)];
		return hat[3] > 127 ? hat : base;
	};
	const out = Buffer.alloc(CELL * CELL * 4);
	for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) {
		const sum = [0, 0, 0, 0];
		for (let i = 0; i < FINE * FINE; i++) {
			const px = (x + ((i % FINE) + 0.5) / FINE - CELL / 2) / side, py = (y + (Math.floor(i / FINE) + 0.5) / FINE - CELL / 2) / side;
			for (const { m, r, d, u, v, light } of faces) {
				const [dx, dy, area] = [px - m[0], py - m[1], r[0] * d[1] - r[1] * d[0]];
				const [a, b] = [(dx * d[1] - dy * d[0]) / area + 0.5, (dy * r[0] - dx * r[1]) / area + 0.5];
				if (a < 0 || a >= 1 || b < 0 || b >= 1) continue;
				const c = colour(u + Math.floor(a * 8), v + Math.floor(b * 8));
				for (let k = 0; k < 3; k++) sum[k] += c[k] * light;
				sum[3]++;
				break;
			}
		}
		if (sum[3]) out.set([sum[0] / sum[3], sum[1] / sum[3], sum[2] / sum[3], (255 * sum[3]) / (FINE * FINE)].map(Math.round), (y * CELL + x) * 4);
	}
	return out;
}

const ids = Object.keys(icons).sort();
const cells = await Promise.all(ids.map((id) => (icons[id].kind === "flat" ? flat(icons[id].png) : head(icons[id].skin))));
const height = Math.ceil(ids.length / ACROSS) * CELL;
await sharp({ create: { width: ACROSS * CELL, height, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
	.composite(cells.map((input, i) => ({ input, raw: { width: CELL, height: CELL, channels: 4 }, left: (i % ACROSS) * CELL, top: Math.floor(i / ACROSS) * CELL })))
	.webp({ lossless: true, effort: 6 }).toFile("src/assets/items.webp");
fs.writeFileSync("src/calculator/items.json", JSON.stringify(ids) + "\n");
console.log(ids.length, "pictures,", fs.statSync("src/assets/items.webp").size, "bytes");

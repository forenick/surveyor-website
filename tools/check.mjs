// checks the built site in headless Edge: links, sideways scroll, errors, the shaft to try, the HUD boxes, the menu, search and the docs menu
// "outside" looks at what changes without us: the newest release, the Discord invite and, with SITE, the headers
// run: npm run build && npm run check [-- <part> [folder for pictures]], parts: pages, picture, letters, gems, try, hud, calculator, search, docs, news, outside
// SITE=https://... checks that address instead of the local build
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { read } from "../worker/index.js";
import { calculatorPage, samplePrices } from "./check-calculator.mjs";

const EDGE = process.env.EDGE ?? "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2", ".json": "application/json", ".wasm": "application/wasm", ".xml": "application/xml", ".mp4": "video/mp4" };
const [only, shots] = process.argv.slice(2);
const problems = [];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const expect = (what, ok, got = "") => { if (!ok) problems.push(`${what} ${got}`.trim()); };

const fileOf = (url) => {
	const at = path.join("dist", decodeURIComponent(url.split(/[?#]/)[0]));
	return at.endsWith(path.sep) || at.endsWith("/") ? path.join(at, "index.html") : at;
};
const server = http.createServer((req, res) => {
	if (req.url === "/prices.json") return res.writeHead(200, { "Content-Type": "application/json" }).end(samplePrices());
	const file = fileOf(req.url);
	if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) return res.writeHead(404).end();
	res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] ?? "application/octet-stream" }).end(fs.readFileSync(file));
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = process.env.SITE ?? `http://127.0.0.1:${server.address().port}`;

// links and texts, straight from the files
const pages = ["/", "/calculator/", "/changelog/", "/privacy/", ...fs.readdirSync("dist/docs").filter((d) => fs.existsSync(`dist/docs/${d}/index.html`)).map((d) => `/docs/${d}/`)];
const html = Object.fromEntries(pages.map((p) => [p, fs.readFileSync(fileOf(p), "utf8")]));
for (const page of pages) {
	const ids = html[page].match(/<h1/g)?.length;
	expect(`${page} has one h1`, ids === 1, ids);
	expect(`${page} has a dot separator or em dash`, !/ · |—/.test(html[page]));
	for (const [, href] of html[page].matchAll(/href="([^"]+)"/g)) {
		if (/^(https|mailto):/.test(href)) continue;
		const [to, id] = href.split("#");
		const target = to || page;
		if (!fs.existsSync(fileOf(target))) problems.push(`${page} links to ${href}, which doesn't exist`);
		else if (id && !fs.readFileSync(fileOf(target), "utf8").includes(`id="${id}"`)) problems.push(`${page} links to ${href}, no such part`);
	}
}

const profile = fs.mkdtempSync(path.join(os.tmpdir(), "surveyor-check-"));
const edge = spawn(EDGE, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", "--hide-scrollbars", "about:blank"], { stdio: "ignore" });
let port;
for (let i = 0; i < 60 && !port; i++) {
	await wait(200);
	try { port = fs.readFileSync(path.join(profile, "DevToolsActivePort"), "utf8").split("\n")[0]; } catch {}
}

async function open(url, width, height, letters = 16) {
	const tab = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" }).then((r) => r.json());
	const ws = new WebSocket(tab.webSocketDebuggerUrl);
	await new Promise((r) => (ws.onopen = r));
	const answers = new Map(), errors = [];
	let id = 0;
	ws.onmessage = (e) => {
		const m = JSON.parse(e.data);
		if (m.method === "Log.entryAdded" && m.params.entry.source === "security") errors.push(m.params.entry.text);
		if (m.id) answers.get(m.id)?.(m.result ?? m.error);
		if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
		if (m.method === "Network.responseReceived" && m.params.response.status >= 400) errors.push(`${m.params.response.status} ${m.params.response.url}`);
	};
	const send = (method, params = {}) => new Promise((resolve, reject) => {
		const timer = setTimeout(() => reject(new Error(`${url}: no answer to ${method} ${params.expression?.slice(0, 90) ?? ""}`)), 12000);
		answers.set(++id, (answer) => { clearTimeout(timer); resolve(answer); });
		ws.send(JSON.stringify({ id, method, params }));
	});
	const run = async (js) => {
		const r = await send("Runtime.evaluate", { expression: js, awaitPromise: true, returnByValue: true });
		if (r.exceptionDetails) throw new Error(`${js.slice(0, 80)}: ${r.exceptionDetails.exception?.description}`);
		return r.result?.value;
	};
	await send("Runtime.enable");
	await send("Network.enable");
	await send("Log.enable");
	await send("Emulation.setFocusEmulationEnabled", { enabled: true });
	await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: width < 600 });
	if (letters !== 16) await send("Page.setFontSizes", { fontSizes: { standard: letters } });
	const { errorText } = await send("Page.navigate", { url: base + url });
	if (errorText) throw new Error(`${base + url} doesn't load, ${errorText}`);
	for (let i = 0; i < 50 && !(await run("document.readyState === 'complete' && location.href !== 'about:blank'")); i++) await wait(100);
	await wait(150);
	const key = async (k, extra = {}) => {
		const text = k === "Enter" ? { text: String.fromCharCode(13), windowsVirtualKeyCode: 13 } : {};
		await send("Input.dispatchKeyEvent", { type: "keyDown", key: k, code: k, ...text, ...extra });
		await send("Input.dispatchKeyEvent", { type: "keyUp", key: k, code: k, ...extra });
		await wait(60);
	};
	const mouse = (type, x, y) => send("Input.dispatchMouseEvent", { type, x, y, button: "left", buttons: type === "mouseReleased" ? 0 : 1, clickCount: 1 });
	return { send, run, key, mouse, errors, close: () => fetch(`http://127.0.0.1:${port}/json/close/${tab.id}`) };
}

async function look(page, width) {
	const tab = await open(page, width, width < 600 ? 812 : 900);
	// the older versions on What's new start closed
	await tab.run(`document.querySelectorAll("main details").forEach((d) => (d.open = true))`);
	expect(`${page} at ${width} scrolls sideways`, !(await tab.run(`document.documentElement.scrollWidth > ${width}`)));
	const outside = await tab.run(`[...document.querySelectorAll("main :is(h1, h2, p, li, td, a, img)")].filter((e) => e.checkVisibility() && !e.closest(".swipe, .gem-row, .hero-scene, .try-pics, .calc > .top") && e.getBoundingClientRect().right > ${width} + 1).map((e) => e.tagName + " " + e.textContent.slice(0, 30))`);
	expect(`${page} at ${width} runs off the side`, !outside.length, outside.slice(0, 3).join(", "));
	const bad = await tab.run(`(async () => { document.querySelectorAll("img[loading=lazy]").forEach((i) => (i.loading = "eager")); for (let n = 0; n < 40 && [...document.images].some((i) => i.src && !i.complete); n++) await new Promise((r) => setTimeout(r, 100));
		return [...document.images].filter((i) => (i.src && !i.naturalWidth) || !i.hasAttribute("alt")).map((i) => i.src) })()`);
	expect(`${page} at ${width} pictures`, !bad.length, bad.join());
	// a word that has to break in a table is cut in the middle, like "usercontent.co m"
	const cut = await tab.run(`[...document.querySelectorAll(".docs-text td")].filter((td) => td.scrollWidth > td.clientWidth + 1).map((td) => td.textContent.slice(0, 30))`);
	expect(`${page} at ${width} has words that don't fit their column`, !cut.length, cut.join(", "));
	const covered = page !== "/" ? [] : await tab.run(`[...document.querySelectorAll(".hero-hud, .box")].filter((e) => e.checkVisibility()).flatMap((box) => { const b = box.getBoundingClientRect(); return [...box.closest("section").querySelectorAll("h1, h2, p, .get > *")].filter((e) => { const r = e.getBoundingClientRect(); return r.right > b.left && r.left < b.right && r.bottom > b.top && r.top < b.bottom; }).map((e) => e.textContent.trim().slice(0, 30)); })`);
	expect(`${page} at ${width} has text under a HUD box`, !covered.length, covered.join(", "));
	const faint = await tab.run(`(() => {
		const light = (c) => { const [r, g, b] = c.match(/[\\d.]+/g).map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05; };
		// the nearest background behind a text, the page's own if there's none
		const behind = (e) => { for (let at = e; at; at = at.parentElement) { const c = getComputedStyle(at).backgroundColor; if (/^rgb\\(/.test(c)) return light(c); } };
		const contrast = (a, b) => Math.max(a, b) / Math.min(a, b);
		const texts = [...document.querySelectorAll("main :is(h1, h2, p, li, td, th, dd, dt, a, span, summary)")].filter((e) => e.checkVisibility() && e.textContent.trim() && !e.closest("[data-slot=button]")).flatMap((e) => [getComputedStyle(e).color, getComputedStyle(e, "::before").content.includes("counter") ? getComputedStyle(e, "::before").color : null].map((c) => [e, c]));
		return [...new Set(texts.filter(([e, c]) => c?.startsWith("rgb") && contrast(light(c), behind(e)) < 4.5).map(([e]) => e.textContent.trim().slice(0, 30)))];
	})()`);
	expect(`${page} at ${width} has text that's hard to read`, !faint.length, faint.slice(0, 3).join(", "));
	const long = await tab.run(`[...document.querySelectorAll("main :is(p, li), body > footer p")].filter((e) => { const c = getComputedStyle(e), size = parseFloat(c.fontSize); return e.checkVisibility() && e.offsetHeight - parseFloat(c.paddingTop) - parseFloat(c.paddingBottom) > 1.9 * parseFloat(c.lineHeight) && !e.querySelector("p, ul, [data-slot=button]") && e.offsetWidth > 36 * size; }).map((e) => e.textContent.trim().slice(0, 30))`);
	expect(`${page} at ${width} has lines that are too long to read`, !long.length, long.slice(0, 3).join(", "));
	if (width < 600) {
		const small = await tab.run(`[...document.querySelectorAll("a, button, summary")].filter((e) => e.checkVisibility() && e.getBoundingClientRect().height < 24).map((e) => e.textContent.trim().slice(0, 30))`);
		expect(`${page} has links too small to tap`, !small.length, small.join(", "));
	}
	if (shots) {
		// all versions open is taller than a picture can be
		await tab.run(`document.querySelectorAll("main details").forEach((d, i) => (d.open = !i))`);
		await wait(page === "/" ? 1700 : 0);
		const height = await tab.run("document.documentElement.scrollHeight");
		const r = await tab.send("Page.captureScreenshot", { format: "jpeg", quality: 85, captureBeyondViewport: true, clip: { x: 0, y: 0, width, height, scale: 1 } });
		fs.mkdirSync(shots, { recursive: true });
		fs.writeFileSync(path.join(shots, `${width}${page.replace(/\W+/g, "-").replace(/-$/, "") || "-home"}.jpg`), Buffer.from(r.data, "base64"));
	}
	expect(`${page} at ${width} errors`, !tab.errors.length, tab.errors.join(" | "));
	await tab.close();
}

// the header and the title lie on the first picture, so their contrast is measured on the pixels behind the letters
async function overPicture() {
	const light = (r, g, b) => { const [x, y, z] = [r, g, b].map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * x + 0.7152 * y + 0.0722 * z + 0.05; };
	const lowest = {};
	const sizes = [[1001, 700], [1024, 768], [1280, 720], [1366, 768], [1440, 900], [1536, 730], [1920, 950], [1920, 1200], [2560, 1300], [3440, 1300]];
	await Promise.all(sizes.map(async ([width, height]) => {
		const tab = await open("/", width, height);
		const texts = await tab.run(`(() => {
			const found = [];
			for (const part of document.querySelectorAll("[data-header], .hero-copy")) {
				const walk = document.createTreeWalker(part, NodeFilter.SHOW_TEXT);
				for (let node; (node = walk.nextNode()); ) {
					const at = node.parentElement, range = document.createRange();
					// buttons and the Beta label have their own background
					if (!node.data.trim() || !at.checkVisibility() || at.closest("[data-slot=button], .beta")) continue;
					range.selectNodeContents(node);
					const color = getComputedStyle(at).color.match(/[\\d.]+/g).map(Number);
					for (const r of range.getClientRects()) if (r.width > 4) found.push({ text: node.data.trim().slice(0, 30), color, x: r.x, y: r.y, w: r.width, h: r.height });
				}
			}
			// the site's security policy blocks a <style>, not this
			const sheet = new CSSStyleSheet();
			sheet.replaceSync("* { animation: none !important; transition: none !important; } :is([data-header], .hero-copy) * { color: transparent !important; text-decoration: none !important; } [data-header] :is(img, svg) { opacity: 0; }");
			document.adoptedStyleSheets.push(sheet);
			return found;
		})()`);
		for (const torches of [1, 0]) {
			await tab.run(`document.querySelector(".torches").style.opacity = ${torches}; new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
			const { data } = await tab.send("Page.captureScreenshot", { format: "png" });
			const { data: px, info } = await sharp(Buffer.from(data, "base64")).removeAlpha().raw().toBuffer({ resolveWithObject: true });
			for (const { text, color, x, y, w, h } of texts) {
				const lights = [];
				for (let v = Math.max(0, Math.floor(y)); v < Math.min(info.height, y + h); v++) for (let u = Math.max(0, Math.floor(x)); u < Math.min(info.width, x + w); u++) { const at = (v * info.width + u) * 3; lights.push(light(px[at], px[at + 1], px[at + 2])); }
				if (!lights.length) continue;
				// the brightest twentieth of what's behind it
				const contrast = light(...color) / lights.sort((a, b) => a - b)[Math.floor(lights.length * 0.95)];
				if (!(lowest[text]?.contrast < contrast)) lowest[text] = { contrast, width, height };
			}
		}
		await tab.close();
	}));
	for (const [text, { contrast, width, height }] of Object.entries(lowest)) expect(`"${text}" on the first picture at ${width} by ${height}`, contrast >= 4.5, `has a contrast of ${contrast.toFixed(1)}`);
	const worst = Object.entries(lowest).sort((a, b) => a[1].contrast - b[1].contrast)[0];
	return `lowest contrast ${worst[1].contrast.toFixed(1)}, "${worst[0]}" at ${worst[1].width} by ${worst[1].height}`;
}

// someone with big letters set in their browser: the text grows along, and nothing leaves the screen or lies over something else
async function bigLetters() {
	const views = ["/", "/calculator/", "/changelog/", "/docs/commands/"].flatMap((page) => [20, 24].flatMap((letters) => [375, 761, 820, 1001, 1200, 1440, 1920].map((width) => ({ page, letters, width }))));
	const one = async ({ page, letters, width }) => {
		const tab = await open(page, width, 900, letters);
		const { size, off, over } = await tab.run(`(() => {
			const range = document.createRange(), box = (node) => { range.selectNodeContents(node); return range.getBoundingClientRect(); };
			const off = [], walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
			for (let node; (node = walk.nextNode()); ) {
				const at = node.parentElement;
				if (!node.data.trim() || !at.checkVisibility() || at.closest(".sr-only, .swipe, script, style, [href='#main']")) continue;
				// on a phone the row of gems scrolls
				if (at.closest(".gem-row") && getComputedStyle(at.closest(".gem-row")).overflowX === "auto") continue;
				const b = box(node);
				if (b.right > innerWidth + 1 || b.left < -1) off.push(node.data.trim().slice(0, 30));
			}
			const rows = [[...document.querySelectorAll("header nav a, header summary")], [...document.querySelectorAll(".gem-row span")], [...document.querySelectorAll(".corpse [data-gain]")], [...document.querySelectorAll(".names li")]];
			const over = rows.flatMap((row) => row.filter((e) => e.checkVisibility()).map((e) => [e.textContent.trim() || e.ariaLabel, box(e)]).flatMap(([name, b], i, all) => all.slice(i + 1).filter(([, c]) => b.right > c.left - 3 && c.right > b.left - 3 && b.bottom > c.top + 1 && c.bottom > b.top + 1).map(([other]) => name + " and " + other)));
			for (const button of document.querySelectorAll("[data-slot=button]")) if (button.checkVisibility() && box(button).width > button.clientWidth) off.push(button.textContent.trim() + " in its button");
			return { size: parseFloat(getComputedStyle(document.querySelector("main p:not(.lead)")).fontSize), off, over };
		})()`);
		const where = `${page} at ${width} with letters of ${letters}`;
		expect(`${where} doesn't grow its text`, size > letters, size);
		expect(`${where} has text off the screen`, !off.length, off.slice(0, 3).join(", "));
		expect(`${where} has texts over each other`, !over.length, over.slice(0, 3).join(", "));
		await tab.close();
	};
	const lane = async () => { for (let v; (v = views.shift()); ) await one(v); };
	const amount = views.length;
	await Promise.all([lane(), lane(), lane(), lane()]);
	return `${amount} views`;
}

async function gemNames() {
	const tab = await open("/", 1001, 900);
	let least = Infinity;
	for (let width = 761; width <= 1441; width += 20) {
		await tab.send("Emulation.setDeviceMetricsOverride", { width, height: 900, deviceScaleFactor: 1, mobile: false });
		const [gap, names] = await tab.run(`(() => {
			const all = [...document.querySelectorAll(".gem-row span")].map((e) => { const range = document.createRange(); range.selectNodeContents(e.lastChild); return [range.getBoundingClientRect(), e.textContent]; });
			return all.slice(1).map(([b, name], i) => [b.left - all[i][0].right, all[i][1] + " and " + name]).filter(([gap]) => gap > -200).sort((a, b) => a[0] - b[0])[0];
		})()`);
		least = Math.min(least, gap);
		expect(`gem names at ${width}`, gap >= 10, `${names} are ${Math.round(gap)} px apart`);
	}
	await tab.close();
	return `at least ${Math.round(least)} px apart`;
}

async function tryShaft() {
	const { rows } = JSON.parse(fs.readFileSync("src/data/calculator.json", "utf8"));
	const words = { MINE: "Mine", CLOSE: "Your call", SKIP: "Skip" };
	const tab = await open("/", 1440, 900);
	let lapis = 3, clicks = 0;
	for (let gem = 0; gem < rows.length; gem++) {
		await tab.run(`document.querySelectorAll(".gem-row input")[${gem}].click()`);
		for (const body of [3, 2, 1, 0, 0, 0, 1, 2]) {
			await tab.run(`document.querySelectorAll(".corpse")[${body}].click()`);
			lapis = lapis === body + 1 ? body : body + 1;
			clicks++;
			const cell = rows[gem].cells[lapis];
			const got = await tab.run(`[document.querySelector(".try-ask").textContent, document.querySelector("[data-verdict]").textContent, document.querySelector("[data-why]").textContent, document.querySelectorAll(".corpse[aria-pressed=true]").length].join("|")`);
			const want = [`${/^[AEIOU]/.test(rows[gem].name) ? "An" : "A"} ${rows[gem].name} shaft with ${lapis} Lapis ${lapis === 1 ? "corpse" : "corpses"}.`, words[cell.state]];
			expect("shaft to try", got.startsWith(want.join("|")) && got.includes(` ${cell.gain.slice(1)} more`) && got.endsWith(`|${lapis}`), `${want.join(" ")} got ${got}`);
		}
		const shown = () => tab.run(`[...document.querySelectorAll(".try-pics img")].map((p, i) => (p.classList.contains("on") ? i : "")).join("")`);
		for (let i = 0; i < 40 && (await shown()) !== String(gem); i++) await wait(50);
		expect("shaft picture", (await shown()) === String(gem), rows[gem].name);
	}
	for (const width of [1440, 1001, 820, 375, 320]) {
		const page = await open("/", width, 900);
		const heights = await page.run(`(() => { const part = document.querySelector("[data-try]"), seen = new Set(); for (const gem of part.querySelectorAll(".gem-row input")) { gem.click(); for (const body of [...part.querySelectorAll(".corpse")].reverse()) { body.click(); seen.add(part.offsetHeight); } } return [...seen]; })()`);
		expect(`shaft to try keeps its height at ${width}`, heights.length === 1, heights.join(", "));
		await page.close();
	}
	expect("shaft to try errors", !tab.errors.length, tab.errors.join());
	await tab.close();
	return clicks;
}

async function hudAndMenu() {
	const tab = await open("/", 1440, 900);
	await tab.run(`document.querySelector("#hud").scrollIntoView({ block: "center" })`);
	const at = () => tab.run(`(() => { const r = document.querySelectorAll(".box")[1].getBoundingClientRect(); return [r.x, r.y, r.width, r.height] })()`);
	const [x, y, w, h] = await at();
	await tab.mouse("mousePressed", x + w / 2, y + h / 2);
	for (let i = 1; i <= 5; i++) await tab.mouse("mouseMoved", x + w / 2 - 40 * i, y + h / 2 + 20 * i);
	await tab.mouse("mouseReleased", x + w / 2 - 200, y + h / 2 + 100);
	const moved = await at();
	expect("HUD box drags", Math.abs(moved[0] - x + 200) < 9 && Math.abs(moved[1] - y - 100) < 9, moved.join());
	await tab.run(`document.querySelectorAll(".box")[1].focus()`);
	await tab.key("ArrowLeft");
	expect("HUD box moves by key", Math.round((await at())[0]) === Math.round(moved[0]) - 10);
	await tab.close();

	const bar = async (page, width, y) => {
		const top = await open(page, width, 900);
		await top.run(`scrollTo({ top: ${y}, behavior: "instant" })`);
		await wait(400);
		const color = await top.run(`getComputedStyle(document.querySelector("body > header")).backgroundColor`);
		await top.close();
		return color;
	};
	const [clear, solid, back, docs] = await Promise.all([bar("/", 1440, 0), bar("/", 1440, 300), bar("/#journal", 1440, 600), bar("/docs/install/", 1440, 0)]);
	expect("the header is clear at the top of the front page", clear === "rgba(0, 0, 0, 0)", clear);
	for (const [where, color] of Object.entries({ "after a scroll": solid, "after a link to a part": back, "in the docs": docs })) expect(`the header is solid ${where}`, /^rgb\(/.test(color), color);

	const phone = await open("/", 375, 812);
	await phone.run(`document.querySelector("[data-menu] summary").click()`);
	expect("phone menu opens", await phone.run(`document.querySelector("[data-menu]").open`));
	await phone.key("Escape");
	expect("phone menu closes", !(await phone.run(`document.querySelector("[data-menu]").open`)));
	await phone.close();
}

async function docsMenu() {
	const tab = await open("/docs/install/", 1440, 900);
	const marked = () => tab.run(`[...document.querySelectorAll(".docs-parts [aria-current=true]")].map((a) => a.textContent).join()`);
	for (const part of ["If you used ShaftJournal", "Updating", "Steps"]) {
		await tab.run(`[...document.querySelectorAll(".docs-parts a")].find((a) => a.textContent === "${part}").click()`);
		await wait(150);
		expect("On this page marks the part you picked", (await marked()) === part, `${part}, got ${await marked()}`);
	}
	await tab.close();
}

async function whatsNew() {
	const { version } = JSON.parse(fs.readFileSync("src/data/site.json", "utf8"));
	const shown = (tab) => tab.run(`[...document.querySelectorAll(".versions details[open]")].map((v) => v.querySelector("h2").textContent)`);
	const older = await open("/changelog/#v0.29.0", 1440, 900);
	expect("an address with a version opens it", (await shown(older)).includes("0.29.0"), (await shown(older)).join());
	await older.run(`document.getElementById("v0.28.0").click()`);
	expect("opening a version puts it in the address", (await older.run("location.hash")) === "#v0.28.0");
	expect("What's new errors", !older.errors.length, older.errors.join());
	await older.close();

	const tab = await open("/changelog/?find=vanguard", 375, 812);
	const lines = () => tab.run(`[...document.querySelectorAll(".versions li")].filter((l) => l.checkVisibility()).map((l) => l.textContent)`);
	const count = () => tab.run(`document.querySelector("[data-find-count]").textContent`);
	const type = async (words) => {
		await tab.run(`document.querySelector("[data-find]").focus(); document.querySelector("[data-find]").select()`);
		await tab.send("Input.insertText", { text: words });
		await wait(50);
	};
	const found = await lines();
	expect("find in What's new shows only the hits", found.length > 1 && found.every((l) => /vanguard/i.test(l)), found.length);
	expect("find in What's new counts them", (await count()).startsWith(`${found.length} changes in `), await count());
	expect("find in What's new leaves no empty headings", !(await tab.run(`[...document.querySelectorAll(".versions details")].some((v) => { const seen = [...v.children].slice(1).filter((e) => e.checkVisibility()).map((e) => e.tagName); return seen.some((tag, i) => tag !== "UL" && !(seen[i + 1] > tag)); })`)));
	await type("zzzqx");
	expect("find in What's new without hits says so", (await count()).startsWith("Nothing found") && !(await lines()).length);
	await tab.run(`document.querySelector("[data-find]").select()`);
	await tab.key("Delete", { windowsVirtualKeyCode: 46 });
	expect("an empty box brings What's new back", (await shown(tab)).join() === version && (await tab.run("location.href")).endsWith("/changelog/"), (await shown(tab)).join());
	expect("What's new errors", !tab.errors.length, tab.errors.join());
	await tab.close();
	return version;
}

async function outside() {
	const site = JSON.parse(fs.readFileSync("src/data/site.json", "utf8"));
	const short = fs.readFileSync("public/_redirects", "utf8");
	for (const [name, link] of [["discord", site.discord], ["discord/", site.discord], ["github", site.code], ["github/", site.code]]) expect(`/${name} goes to the link in site.json`, short.includes(`/${name} ${link} 302`));
	const feed = await fetch(`${site.code}/releases.atom`).then((r) => r.text());
	const newest = feed.match(/releases\/tag\/v?([^"+%]+)/)?.[1];
	expect("site.json has the newest release", newest === site.version, `newest is ${newest}, the site says ${site.version}`);
	for (const link of fs.readFileSync("dist/index.html", "utf8").match(/https:[^"]+\/releases\/tag\/[^"]+/g)) {
		const { status } = await fetch(link);
		expect("the download button's page exists", status === 200, `${link} gives ${status}`);
	}
	for (const [file, text] of [["site.json", JSON.stringify(site)], ...fs.readdirSync("src/content/docs").map((f) => [f, fs.readFileSync(`src/content/docs/${f}`, "utf8")])]) {
		for (const [, code] of text.matchAll(/discord\.gg\/(\w+)/g)) {
			const invite = await fetch(`https://discord.com/api/v10/invites/${code}?with_expiration=true`).then((r) => r.json());
			expect(`Discord invite in ${file}`, invite.code === code && !invite.expires_at, invite.expires_at ? `stops working on ${invite.expires_at.slice(0, 10)}` : invite.message);
		}
	}
	// read stops when Hypixel's answer looks different
	const { at, prices } = read(await (await fetch("https://api.hypixel.net/v2/skyblock/bazaar")).text());
	expect("Hypixel's Bazaar prices", at > Date.now() - 20 * 60_000 && prices.FLAWLESS_JADE_GEM > 0, new Date(at).toISOString());
	if (!process.env.SITE) return;
	const page = await fetch(base + "/");
	for (const name of ["x-content-type-options", "referrer-policy", "x-frame-options", "strict-transport-security", "permissions-policy"]) expect(`header ${name}`, page.headers.has(name));
	const test = base.includes("workers.dev");
	expect(test ? "the test address stays out of search engines" : "search engines may show the site", page.headers.has("x-robots-tag") === test);
	const missing = await fetch(`${base}/not/a/page/`);
	expect("a page that doesn't exist gives a 404", missing.status === 404 && (await missing.text()).includes("This shaft is empty"), missing.status);
}

async function search() {
	const tab = await open("/docs/install/", 1440, 900);
	const shown = () => tab.run(`document.querySelector("[data-search]").checkVisibility()`);
	const bright = async () => {
		const { data } = await tab.send("Page.captureScreenshot", { clip: { x: 0, y: 0, width: 1440, height: 64, scale: 1 } });
		return (await sharp(Buffer.from(data, "base64")).greyscale().stats()).channels[0].max;
	};
	const before = await bright();
	await tab.key("k", { modifiers: 2, code: "KeyK", windowsVirtualKeyCode: 75 });
	await wait(300);
	expect("Ctrl+K opens search", await shown());
	expect("search darkens the header too", (await bright()) < before / 2);
	expect("search field has focus", await tab.run(`document.activeElement === document.querySelector("[data-search]")`));
	for (const [words, page] of [["owo", "/docs/install/"], ["hud", "/docs/hud/"], ["sacks", "/docs/trouble/"], ["ironman", "/docs/"], ["scatha", "/changelog/"]]) {
		await tab.run(`document.querySelector("[data-search]").value = ""`);
		await tab.send("Input.insertText", { text: words });
		let hits = "";
		for (let i = 0; i < 25 && !hits; i++) { await wait(100); hits = await tab.run(`[...document.querySelectorAll("[data-search-found] a")].map((a) => new URL(a.href).pathname).join()`); }
		expect(`search for ${words}`, hits.includes(page), hits || "nothing");
		await tab.run(`document.querySelector("[data-search-found]").replaceChildren()`);
	}
	await tab.run(`document.querySelector("[data-search]").value = ""`);
	await tab.send("Input.insertText", { text: "zzzqx" });
	await wait(700);
	expect("search with no hits says so", (await tab.run(`document.querySelector("[data-search-found]").textContent`)).startsWith("Nothing found"));
	await tab.key("Escape", { windowsVirtualKeyCode: 27 });
	for (let i = 0; i < 20 && (await shown()); i++) await wait(100);
	expect("Escape closes search", !(await shown()));
	// a hit on the page you're on: the focus goes along to that part
	await tab.key("K", { modifiers: 10, code: "KeyK", windowsVirtualKeyCode: 75 });
	await wait(300);
	await tab.run(`document.querySelector("[data-search]").value = ""; document.querySelector("[data-search-found]").replaceChildren()`);
	await tab.send("Input.insertText", { text: "shaftjournal" });
	let hit = "";
	for (let i = 0; i < 25 && !hit; i++) { await wait(100); hit = await tab.run(`document.querySelector('[data-search-found] a[href*="/docs/install/"]')?.hash ?? ""`); }
	expect("search reads out how much it found", /\d pages? found/.test(await tab.run(`document.querySelector("[data-search-count]").textContent`)));
	await tab.run(`document.querySelector('[data-search-found] a[href*="/docs/install/"]').click()`);
	let focus = "";
	for (let i = 0; i < 30 && focus !== hit.slice(1); i++) { await wait(100); focus = await tab.run(`document.activeElement.id`); }
	expect("a hit on the same page takes the focus along", hit && focus === hit.slice(1), `wanted ${hit}, got ${focus}`);
	expect("search errors", !tab.errors.length, tab.errors.join());
	await tab.close();
}

try {
	const parts = { pages: async () => {
		const views = pages.flatMap((p) => [1440, 1024, 820, 375, 320].map((w) => () => look(p, w)));
		const lane = async () => { for (let v; (v = views.shift()); ) await v(); };
		await Promise.all([lane(), lane(), lane(), lane()]);
		return `${pages.length} pages at 5 widths`;
	}, picture: overPicture, letters: bigLetters, gems: gemNames, try: async () => `${await tryShaft()} corpse clicks`, hud: hudAndMenu, calculator: () => calculatorPage(open, expect, base), search, docs: docsMenu, news: whatsNew, outside };
	await Promise.all(Object.entries(parts).filter(([name]) => !only || only === name).map(async ([name, run]) => {
		const start = Date.now();
		try { console.log(name, (await run()) ?? "", `${((Date.now() - start) / 1000).toFixed(1)} s`); } catch (e) { problems.push(`${name} stopped, ${e.message}`); }
	}));
} finally {
	edge.kill();
	server.close();
	await wait(300);
	fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
}
for (const p of problems) console.log("PROBLEM", p);
console.log(problems.length ? `${problems.length} problems` : "all good");
process.exit(problems.length ? 1 : 0);

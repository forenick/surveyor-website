// after a release of the mod: puts its version, date and changelog on the site
// run: npm run changelog, then npm run changelog -- 1 4 9 with the numbers of the three lines for the front page
import fs from "node:fs";

const SITE = "src/data/site.json", CHANGELOG = "src/data/changelog.md";
const site = JSON.parse(fs.readFileSync(SITE, "utf8"));
const save = () => fs.writeFileSync(SITE, JSON.stringify(site, null, "\t") + "\n");
const get = async (url) => {
	const answer = await fetch(url);
	if (!answer.ok) throw new Error(`${url} gives ${answer.status}`);
	return answer.text();
};
// the lines of one version, without who they came from and without the full stop
const linesOf = (changelog, version) => {
	const part = changelog.split(/^## /m).find((p) => p.startsWith(`${version} (`));
	if (!part) throw new Error(`the changelog has no ${version}`);
	return { date: part.match(/\((\d{4}-\d\d-\d\d)\)/)[1], lines: [...part.matchAll(/^- (.+)$/gm)].map(([, line]) => line.replace(/ \((?:\[#\d+\]|reported by|suggested by).*/, "").replace(/\.$/, "")) };
};

const picks = process.argv.slice(2).map(Number);
if (picks.length) {
	const { lines } = linesOf(fs.readFileSync(CHANGELOG, "utf8"), site.version);
	if (picks.length !== 3 || picks.some((n) => !lines[n - 1])) throw new Error(`pick three numbers from 1 to ${lines.length}`);
	site.news = picks.map((n) => lines[n - 1]);
	save();
	console.log(`on the front page now:\n${site.news.join("\n")}`);
} else {
	const feed = await get(`${site.code}/releases.atom`);
	// the first one is the newest. a separate 26.3 release has the same number
	const version = feed.match(/releases\/tag\/v?([^"+%]+)/)[1];
	const changelog = (await get(`${site.code.replace("github.com", "raw.githubusercontent.com")}/v${version}/CHANGELOG.md`)).replaceAll("\r\n", "\n");
	const { date, lines } = linesOf(changelog, version);
	fs.writeFileSync(CHANGELOG, changelog);
	site.version = version;
	site.released = new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
	save();
	console.log(`${version} of ${site.released} is on the site. Its lines:\n`);
	lines.forEach((line, i) => console.log(String(i + 1).padStart(3), line));
	console.log("\nPick three for the front page: npm run changelog -- 1 4 9");
}

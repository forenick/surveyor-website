import text from "@/data/changelog.md?raw";
import site from "@/data/site.json";

// older ones came out several times a day, before the mod was public
const OLDEST = "0.21.1";

// who it came from stands apart, so a page can show it dimmer
export interface Line { what: string; who: string }
export interface Version { name: string; date: string; blocks: { tag: "h3" | "h4" | "ul"; text: string; lines: Line[] }[] }

const split = (line: string): Line => {
	const at = line.search(/ \((?:\[#\d+\]|reported by|suggested by)/);
	return at < 0 ? { what: line, who: "" } : { what: line.slice(0, at), who: line.slice(at) };
};

const all: Version[] = text.split(/^## /m).slice(1).flatMap((part) => {
	const [head, ...lines] = part.split("\n");
	const [, name, date] = head.match(/^(\S+) \((\d{4}-\d\d-\d\d)\)/) ?? [];
	if (!name) return [];
	const blocks: Version["blocks"] = [];
	for (const line of lines.filter((l) => l.trim())) {
		const [, mark, rest] = line.match(/^(####|###|-) (.+)/) ?? [];
		if (!mark) throw new Error(`the changelog of ${name} has a line this page can't show: ${line}`);
		if (mark !== "-") blocks.push({ tag: mark === "###" ? "h3" : "h4", text: rest, lines: [] });
		else if (blocks.at(-1)?.tag === "ul") blocks.at(-1)!.lines.push(split(rest));
		else blocks.push({ tag: "ul", text: "", lines: [split(rest)] });
	}
	return [{ name, date, blocks }];
});

export const versions = all.slice(0, all.findIndex((v) => v.name === OLDEST) + 1);
if (versions[0]?.name !== site.version) throw new Error(`the changelog starts at ${versions[0]?.name}, site.json says ${site.version}: npm run changelog`);
for (const line of site.news) {
	if (!versions[0].blocks.some((b) => b.lines.some((l) => l.what.startsWith(line)))) throw new Error(`"${line}" isn't in the changelog of ${site.version}, pick new lines for news in site.json`);
}

export const day = (date: string) => new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

// everyone the changelog names, who helped most first
const times = new Map<string, number>();
for (const [, github, discord] of text.matchAll(/\bby (?:@([\w-]+)|(\S+) on Discord)/g)) {
	const key = github ? `@${github}` : discord;
	times.set(key, (times.get(key) ?? 0) + 1);
}
export const helpers = [...times].sort((a, b) => b[1] - a[1]).map(([key]) => (key.startsWith("@") ? { name: key.slice(1), href: `https://github.com/${key.slice(1)}` } : { name: key, href: undefined }));

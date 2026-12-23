// gets the mod's changelog as it was at the release in site.json, for the page What's new
// run after changing the version there: npm run changelog
import fs from "node:fs";

const { code, version } = JSON.parse(fs.readFileSync("src/data/site.json", "utf8"));
const url = `${code.replace("github.com", "raw.githubusercontent.com")}/v${version}/CHANGELOG.md`;
const answer = await fetch(url);
if (!answer.ok) throw new Error(`${url} gives ${answer.status}`);
fs.writeFileSync("src/data/changelog.md", (await answer.text()).replaceAll("\r\n", "\n"));
console.log(`changelog of ${version} saved, now pick the three lines for "news" in site.json`);

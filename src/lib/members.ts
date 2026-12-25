import site from "@/data/site.json";

// rounded down, so it's still true when the last build is a while ago
export const members = await count().then((n) => `${(Math.floor(n / 10) * 10).toLocaleString("en-US")}+`, (error) => {
	// a build never stops because Discord is down, the button just has no number then
	console.warn(`No member count for the Discord button: ${error.message}`);
	return "";
});

async function count() {
	const code = site.discord.split("/").pop();
	const response = await fetch(`https://discord.com/api/v10/invites/${code}?with_counts=true`, { signal: AbortSignal.timeout(8000) });
	if (!response.ok) throw new Error(`Discord says ${response.status}`);
	const { approximate_member_count: n } = await response.json();
	if (!(n >= 10)) throw new Error(`Discord's answer has ${n} members`);
	return n as number;
}

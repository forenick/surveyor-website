// today's Bazaar prices from the site's own /prices.json, see worker/index.js
export interface Bazaar {
	// when Hypixel made them, in milliseconds
	at: number;
	// the highest buy order, by item
	prices: Record<string, number>;
}

const EVERY = 5 * 60_000;

async function ask(): Promise<Bazaar | undefined> {
	try {
		const response = await fetch("/prices.json", { signal: AbortSignal.timeout(10_000) });
		if (!response.ok) return undefined;
		const got: Bazaar = await response.json();
		return got.at && got.prices ? got : undefined;
	} catch {
		return undefined;
	}
}

export const first = ask();

// new ones every 5 minutes, only while someone looks
export function watch(got: (bazaar: Bazaar) => void, tick: () => void) {
	let asked = Date.now();
	const look = async () => {
		if (document.hidden) return;
		tick();
		if (Date.now() - asked < EVERY) return;
		asked = Date.now();
		const bazaar = await ask();
		if (bazaar) got(bazaar);
	};
	setInterval(look, 30_000);
	document.addEventListener("visibilitychange", look);
}

export function ago(at: number): string {
	const minutes = Math.max(0, Math.floor((Date.now() - at) / 60_000));
	if (minutes < 2) return "from a minute ago";
	const [n, word] = minutes < 60 ? [minutes, "minute"] : minutes < 48 * 60 ? [Math.floor(minutes / 60), "hour"] : [Math.floor(minutes / 1440), "day"];
	return `from ${n} ${word}${n === 1 ? "" : "s"} ago`;
}

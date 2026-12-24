// the miner in the first picture. he's in the picture itself too, so without this he just stands still
const scene = document.querySelector<HTMLElement>(".hero-scene")!;
const videos = [...document.querySelectorAll<HTMLVideoElement>(".miner")];
const still = matchMedia("(prefers-reduced-motion: reduce)");
let ready = false, loading = false, inView = false;

function run() {
	const go = ready && inView && !still.matches && !document.hidden;
	scene.classList.toggle("is-moving", ready && !still.matches);
	for (const video of videos) {
		// a phone that saves its battery refuses to play
		if (go) video.play().catch((error) => error.name === "NotAllowedError" && scene.classList.remove("is-moving"));
		else video.pause();
	}
}

// the two lie over each other, with and without the torches' light, so they start every loop together
function again() {
	for (const video of videos) video.currentTime = 0;
	run();
}

async function load() {
	if (loading || still.matches) return;
	loading = true;
	await Promise.all(videos.map(async (video) => {
		// as a whole file: the host doesn't send parts, and Safari only plays from an address that does
		const file = await fetch(video.dataset.src!);
		if (!file.ok) throw new Error(`${file.status} for the miner`);
		video.src = URL.createObjectURL(await file.blob());
		await new Promise((done) => video.addEventListener("loadeddata", done, { once: true }));
	}));
	ready = true;
	videos[0].addEventListener("ended", again);
	document.addEventListener("visibilitychange", run);
	new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; run(); }).observe(scene);
}

const begin = () => load().catch(() => {});
still.addEventListener("change", () => (ready ? run() : begin()));
// after the page itself, and once the torches are lit
const later = () => setTimeout(begin, 2000);
if (document.readyState === "complete") later();
else addEventListener("load", later);

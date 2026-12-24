import items from "./items.json";

type Kid = Node | string | false | undefined;

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, string | number | boolean | undefined> = {}, ...kids: Kid[]): HTMLElementTagNameMap[K] {
	const e = document.createElement(tag);
	for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== false) e.setAttribute(k, v === true ? "" : String(v));
	e.append(...kids.filter((k): k is Node | string => k !== undefined && k !== false));
	return e;
}

// a picture's place in the one file, the same as Pic.astro
export function setPic(e: HTMLElement, id: string | undefined) {
	const at = items.indexOf(id ?? "");
	e.classList.toggle("none", at < 0);
	if (at < 0) return;
	e.style.setProperty("--x", String(at % 8));
	e.style.setProperty("--y", String(Math.floor(at / 8)));
}
export const hasPic = (id: string) => items.includes(id);
export function pic(id: string | undefined): HTMLSpanElement {
	const e = el("span", { class: "pic" });
	setPic(e, id);
	return e;
}

const STEPS: Record<string, [number, number]> = { ArrowRight: [0, 1], ArrowLeft: [0, -1], ArrowDown: [1, 0], ArrowUp: [-1, 0] };
export const arrow = (e: KeyboardEvent) => STEPS[e.key];

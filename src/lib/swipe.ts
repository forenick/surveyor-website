// the keyboard has to reach a picture that scrolls, one that fits is no stop for Tab
const wide = [...document.querySelectorAll<HTMLElement>(".swipe")];
const reach = () => {
	for (const shot of wide) {
		const scrolls = shot.scrollWidth > shot.clientWidth;
		shot.toggleAttribute("tabindex", scrolls);
		if (scrolls) shot.tabIndex = 0;
		for (const [name, value] of [["role", "group"], ["aria-label", "Picture, scrolls sideways"]]) scrolls ? shot.setAttribute(name, value) : shot.removeAttribute(name);
	}
};
addEventListener("resize", reach);
reach();

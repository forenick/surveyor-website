import { tv } from "tailwind-variants";

export const button = tv({
	base: [
		"inline-flex items-center justify-center gap-2.5 rounded-md font-semibold tracking-[-0.01em] whitespace-nowrap no-underline",
		"[&_svg]:pointer-events-none [&_svg]:shrink-0",
		"transition-colors duration-150",
		"disabled:pointer-events-none disabled:opacity-50 data-disabled:pointer-events-none data-disabled:opacity-50",
	],
	variants: {
		variant: {
			default: "bg-foreground text-background hover:bg-white active:bg-[#cfd8dd]",
			second: "bg-border text-foreground hover:bg-[#303942]",
			quiet: "bg-muted text-text hover:text-foreground font-normal",
			ghost: "text-muted-foreground hover:text-foreground",
		},
		size: {
			md: "min-h-[52px] px-6 text-[17px] [&_svg]:size-[1.2em]",
			sm: "h-11 px-3.5 text-[15px] [&_svg]:size-4.5",
			"icon-sm": "size-11 [&_svg]:size-5",
		},
	},
	defaultVariants: {
		variant: "default",
		size: "md",
	},
});

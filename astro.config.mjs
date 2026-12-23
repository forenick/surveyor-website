import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";
import mdx from "@astrojs/mdx";

export default defineConfig({
	site: "https://surveyormod.com",
	trailingSlash: "always",
	integrations: [mdx()],
	// the pages outside the docs have straight quotes too
	markdown: { smartypants: false },
	devToolbar: { enabled: false },
	vite: { plugins: [tailwindcss()] },
	security: {
		// only what's on the site itself may run or load. visitor counts from somewhere else need a line here first
		csp: {
			directives: ["default-src 'none'", "img-src 'self'", "font-src 'self'", "connect-src 'self'", "worker-src 'self'", "base-uri 'none'", "form-action 'none'"],
			// search is WebAssembly
			scriptDirective: { resources: ["'self'", "'wasm-unsafe-eval'"] },
			// the gem colours are in style attributes
			styleDirective: { resources: ["'self'", { resource: "'unsafe-inline'", kind: "attribute" }] },
		},
	},
});

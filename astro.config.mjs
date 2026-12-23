import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";
import mdx from "@astrojs/mdx";

export default defineConfig({
	site: "https://surveyormod.com",
	trailingSlash: "always",
	integrations: [mdx()],
	devToolbar: { enabled: false },
	vite: { plugins: [tailwindcss()] },
});

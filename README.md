# Surveyor website

The site of [Surveyor](https://github.com/forenick/surveyor), an open source mining mod for Hypixel SkyBlock.

Found a mistake in the docs? The pages are in `src/content/docs/`. Change the text and open a pull request.

## Run it

You need Node 22 or newer.

```
npm install
npm run dev
```

Search only works after a build:

```
npm run build
npm run preview
```

`npm run check` opens the built site in Edge and checks the links, the texts that run off the side, the shaft to try, the HUD boxes and search.

## Where things are

| What | Where |
| --- | --- |
| Docs pages | `src/content/docs/` |
| Front page | `src/pages/index.astro` and `src/components/home/` |
| Colours, font and sizes | top of `src/styles/starwind.css` |
| Version, links and dates | `src/data/site.json` |
| The Calculator's numbers | `src/data/calculator.json`, written by the mod |
| Pictures of the mod | cut by `tools/pictures.mjs` |

## Online

Cloudflare builds every push with `npm run build`, with the settings in `wrangler.jsonc`. Other branches get their own test address.

## After a Surveyor release

1. Change the version and date in `src/data/site.json`.
2. Read the docs pages of what changed.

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

`npm run check` opens the built site in Edge and checks the links, the texts that run off the side, big letters set in the browser, the shaft to try, the HUD boxes and search.
It also says when the site is behind on the newest release or the Discord invite stops working. `SITE=https://... npm run check` does the same for an address that's online.

## Where things are

| What | Where |
| --- | --- |
| Docs pages | `src/content/docs/` |
| Front page | `src/pages/index.astro` and `src/components/home/` |
| Colours, font and sizes | top of `src/styles/starwind.css` |
| Version, links and dates | `src/data/site.json` |
| What's new and the names under Thanks to | `src/data/changelog.md`, fetched by `npm run changelog`. Don't edit it here |
| The Calculator's numbers | `src/data/calculator.json`, written by `tools/pictures.mjs` from the mod's own table |
| Pictures of the mod | cut by `tools/pictures.mjs`, all from one run so the numbers match |

## Online

Cloudflare builds every push with `npm run build`, with the settings in `wrangler.jsonc`. Other branches get their own test address.

Something wrong online? In Cloudflare, open the site's Deployments and roll back to the one before. Then undo the change here too, or the next push puts it back.

The page only loads things from the site itself, see `security` in `astro.config.mjs`. Something from another address has to be added there first.

## After a Surveyor release

1. Run `npm run changelog`. It puts the version, date and changelog of the newest release on the site and shows its lines with a number. Pick three for the front page: `npm run changelog -- 1 4 9`. The build stops when they're still from an older version. The download buttons follow the version. Both jars are in one GitHub release, so one button is enough.
2. Other Minecraft, Fabric Loader, Fabric API or owo-lib version? Change `src/content/docs/install.mdx`, and the hero and the Install part of `src/pages/index.astro`.
3. Read the docs pages of what changed. New pictures? The texts next to Progression and the session card on the front page name amounts from them.
4. `npm run build` and `npm run check`.

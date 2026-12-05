# Year in Chats

A static site that turns a year of someone's AI chats into story cards they can post. The visitor picks an AI (ChatGPT, Claude, Gemini, Grok, Perplexity, Muse or Kimi), the site opens that AI with a prompt, the AI writes the year as a small JSON "story", and the site renders it as a tap-through deck and exports each card as a 1080 x 1920 image.

"Year in Chats" is a working name. Live at https://year-in-chats.vercel.app (Vercel project `year-in-chats`).

## The rule that shapes everything

Nothing is stored server side. There is no database, no auth, no API routes and no analytics on story content. The story reaches the page in the link fragment (`#s=...`, which browsers never send to a server) or by paste, and lives in the tab's session storage. Keep it that way: `next.config.ts` uses `output: "export"`, so anything that needs a server will fail the build.

Outside apps cannot read chat history from ChatGPT, Claude or Gemini through a login, which is why the visitor's own AI does the reading.

Keep that rule in the code, but keep it out of the interface. The owner asked for the "nothing is sent to a server" lines to be removed from the app as too much (December 2026). Don't add them back to screens or cards.

## How a story gets in

- From an AI: `lib/prompt.ts` lists each AI and whether its link can carry the prompt (`prefill`). ChatGPT, Claude, Grok and Perplexity take `?q=`. Gemini, Muse and Kimi have no documented link, so `Waiting.tsx` has the visitor copy the prompt first and tells them to paste it before they leave.
- From an export: `lib/chatExport.ts` reads a ChatGPT or Claude export ZIP in the browser and returns a counts-only story. `App.tsx` lays those counts over the AI's story, in whichever order they arrive. Counts are numbers only and sit in local storage so a story link opened in a new tab still gets them.

## Stack

- Next.js 16 (App Router, static export), React 19, TypeScript
- Tailwind CSS v4 for tokens (`@theme static` in `app/globals.css`). The deck itself is hand-written CSS in the same file, sized with container query units so a card looks the same on screen and in the exported image.
- Fonts are self-hosted through `@fontsource` so the image export can embed them
- `modern-screenshot` draws a card to PNG in the browser
- Vitest for unit tests
- Hosted on Vercel

Next.js 16 differs from older versions. Read the guide in `node_modules/next/dist/docs/` before changing framework code (see `AGENTS.md`).

## Layout

```
app/            layout, the single page, globals.css (tokens + all deck styles)
                icon.svg is the favicon art. favicon.ico and apple-icon.png are rendered from it.
components/
  App.tsx       flow: home -> waiting -> deck. Reads the link fragment and session storage.
  Home.tsx      pick an AI, optional first name, sample
  Waiting.tsx   paste the story back
  Deck.tsx      the deck: navigation, edit text, remove card, save images
  cards.tsx     story -> cards. A card exists only when its data does.
lib/
  story.ts      the Story type, parsing and cleaning of untrusted input, sample data
  prompt.ts     the prompt the visitor's AI runs, and the link for each AI
  chatExport.ts ChatGPT or Claude export -> exact counts for the year, and the merge with a story
  export.ts     card -> PNG, share sheet or download
  utils/cn.ts
tests/unit/     Vitest
docs/           the preview image used in the README
```

Path alias: `@/*` is the repo root.

## Working on it

```
npm run dev      # local dev server
npm run build    # static export to out/
npm run lint
npm test
```

- Story text is untrusted. Render it as React text only, never as HTML.
- If the story shape changes, change `lib/story.ts`, the JSON shape in `lib/prompt.ts` and the tests together.
- Card copy is plain: no em dashes, no hype words, short sentences.
- Privacy rules for what the AI may include live in step 3 of the prompt in `lib/prompt.ts`.

## Environment variables

None.

## Branches

`main` is production on Vercel. `develop` is staging. Work on `develop` or a feature branch and merge to `main` to release.

## Not done yet

- Not run against real output from any of the AIs. Only tested with hand-written stories. Grok, Perplexity, Muse and Kimi links are untested on real devices.
- The export reader is tested with small made-up files. A very large real export is parsed in memory and may be too much for a phone.
- Image export is tested in desktop Chromium, not on iPhone Safari.
- Text edits live in the page only. A reload brings back the original story.

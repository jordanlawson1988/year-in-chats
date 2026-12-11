# Year in Chats

A static site that turns a year of someone's AI chats into story cards they can post. The visitor picks an AI (ChatGPT, Claude, Gemini, Grok, Perplexity, Muse or Kimi), the site opens that AI with a prompt, the AI writes the year as a small JSON "story", and the site renders it as a tap-through deck and exports each card as a 1080 x 1920 image.

"Year in Chats" is a working name. Live at https://year-in-chats.vercel.app (Vercel project `year-in-chats`).

## The rule that shapes everything

Nothing is stored server side. There is no database, no auth, no API routes and no analytics on story content. The story reaches the page in the link fragment (`#s=...`, which browsers never send to a server) or by paste, and lives in the tab's session storage, together with the visitor's text edits and removed cards. Keep it that way: `next.config.ts` uses `output: "export"`, so anything that needs a server will fail the build.

Outside apps cannot read chat history from ChatGPT, Claude or Gemini through a login, which is why the visitor's own AI does the reading.

Keep that rule in the code, but keep it out of the interface. The owner asked for the "nothing is sent to a server" lines to be removed from the app as too much (December 2026). Don't add them back to screens or cards.

## How a story gets in

- From an AI: `lib/prompt.ts` lists each AI and whether its link can carry the prompt (`prefill`). ChatGPT, Claude, Grok and Perplexity take `?q=`. Perplexity also sends it without a tap (`sends`). Gemini, Muse and Kimi have no link we could confirm, so `Waiting.tsx` has the visitor copy the prompt first and tells them to paste it before they leave. The comment above `AIS` says what is known about each link and how it was checked.
- `parseStory` in `lib/story.ts` takes whatever the visitor brings back: a link, a code block, or a whole reply. JSON written out in the text is tried before a link, and the last story in the text wins.
- From an export: `lib/chatExport.ts` reads a ChatGPT or Claude export ZIP in the browser and returns a counts-only story. The file is read as a stream. `lib/jsonItems.ts` hands over one conversation at a time, so a large export never sits in memory whole. Don't go back to parsing the whole file at once. `App.tsx` lays the counts over the AI's story, in whichever order they arrive. Counts are numbers only and sit in local storage so a story link opened in a new tab still gets them. The first name for the cover sits there too, because an AI often leaves it out of the story.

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
  cards.tsx     story -> cards. A card exists only when its data does. Editable text is a <T>.
  Backdrop.tsx  the moving background on a tablet or desktop. useGlow tints it with a card color.
  Preview.tsx   the sample deck playing beside the home screen on a desktop
  useDesktop.ts the desktop breakpoint (1024px), shared with the desktop rules in globals.css
  StartOver.tsx "Start over" button that asks first (a native modal dialog), on the waiting screen and the deck
lib/
  story.ts      the Story type, parsing and cleaning of untrusted input, sample data
  prompt.ts     the prompt the visitor's AI runs, and the link for each AI
  chatExport.ts ChatGPT or Claude export -> exact counts for the year, and the merge with a story
  jsonItems.ts  a JSON file as a stream of bytes -> the entries of its list, one at a time
  edits.ts      the visitor's text edits and removed cards, kept in session storage
  export.ts     card -> PNG, share sheet or download
  utils/cn.ts
tests/unit/     Vitest
tests/fixtures/ whole replies from real models, read by tests/unit/replies.test.ts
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
- The prompt travels in a link, so it has to stay short. A test in `tests/unit/prompt.test.ts` fails if a link grows past 4,096 characters.
- Edits are typed straight into the page with `contenteditable`, outside React. `Deck.tsx` saves each one by card id and the position of its `<T>` on that card, and puts them back after a reload. Keep one `<T>` out of another, and treat what comes back from storage as untrusted: set it as text, never as HTML.
- Desktop (1024px and up) gets its own layout: the home and waiting panels sit beside a live sample or a step list, and the deck shows the card at 9:16 with arrows and a card list. Below that width the page is the phone layout, unchanged. The backdrop is decoration only and stops under reduced motion.
- Card copy is plain: no em dashes, no hype words, short sentences.
- Privacy rules for what the AI may include live in step 3 of the prompt in `lib/prompt.ts`.

## Environment variables

None.

## Branches

`main` is production on Vercel. `develop` is staging. Work on `develop` or a feature branch and merge to `main` to release.

## Not done yet

All of these need a real account or a real phone. None could be done from a build machine.

- The prompt has only been run through Claude models with a made-up history (see `tests/fixtures/replies/`). It has not been run inside any of the seven apps with a real history.
- The Grok, Perplexity, Muse and Kimi links are unopened on real devices. What `lib/prompt.ts` assumes about them comes from help pages and other people's reports.
- Image export is tested in desktop Chromium, not on iPhone Safari. `lib/export.ts` draws the card again in Safari because of a known font timing problem there, but that path has only run in Chromium with an iPhone user agent.
- The export reader is tested with made-up files, up to 734 MB, in desktop Chromium and Node. It has not been run on a phone or against a real export.
- There is no reader for a Gemini (Google Takeout) export.

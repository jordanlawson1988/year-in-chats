# Year in Chats

Turn a year of your chats with ChatGPT, Claude, Gemini, Grok, Perplexity, Muse or Kimi into story cards you can post, in the style of a music app's year-end recap.

![The home screen and five cards from the sample story](docs/preview.png)

Try it at [year-in-chats.vercel.app](https://year-in-chats.vercel.app). "Year in Chats" is a working name.

## How it works

1. Open the site and pick your AI.
2. The site opens that AI with a prompt ready to send. You tap send. Gemini, Muse and Kimi can't take a prompt from a link, so for those you copy the prompt and paste it in.
3. Your AI reads its own history of your chats and writes your year as a small block of JSON. It ends with a link back to the site, or a code block to copy.
4. The site turns that into a tap-through deck. You edit the text, remove any card you don't want, and save each card as a 1080 x 1920 image for Instagram Stories.

Want to look first? Tap "See a sample" on the home screen.

## Exact counts from an export

Most assistants remember the gist of your past chats but can't count them, so their stories come back without numbers. If you want the numbers, load your chat export.

1. In ChatGPT, open Settings, then Data controls, then Export data. The download link arrives by email.
2. On the home screen, tap "Load my ChatGPT export" and pick the ZIP as it came.
3. The site counts your chats, messages, active days, longest streak, months, weekdays and hours for the year.

You can load the export before or after your AI writes the story. The counts are laid over the story either way. A Claude export works too.

## Why your AI does the reading

As of December 2026, ChatGPT, Claude and Gemini don't give outside apps a way to read your chat history, even after you sign in. Your AI can already see it. So the site asks your AI to do the reading and only handles what your AI hands back.

## What happens to your data

- The site is a static export. It has no database, no accounts and no API routes.
- Your story arrives in the part of the link after the `#`, which browsers don't send to a server, or by paste.
- It stays in your browser tab's session storage until you close the tab or tap "Start over".
- An export file is read in your browser and reduced to counts. Only those numbers are kept, in local storage, so a story link that opens in a new tab can still use them.
- The images are drawn in your browser.

The prompt tells your AI to leave out health, money, job hunting, legal and relationship trouble, religion, politics, other people's names and children's names, and to call work "the day job". You see every card before you save it, and you can edit or remove any of them.

## The story format

A story is one JSON object. Every field is optional as long as the story has something to show, and a card appears only when its data does. A story with no counts still makes a deck.

```json
{
  "v": 1,
  "ai": "ChatGPT",
  "year": 2026,
  "name": "Sam",
  "counted": true,
  "seen": "All 412 chats from this year",
  "totals": {
    "chats": 412,
    "activeDays": 201,
    "streak": 23,
    "streakFrom": "Sep 2",
    "streakTo": "Sep 24",
    "busiestDay": "Oct 14",
    "busiestCount": 9
  },
  "months": [14, 22, 31, 28, 25, 30, 36, 41, 58, 62, 51, 14],
  "weekdays": [71, 78, 64, 60, 52, 44, 43],
  "hours": [2, 1, 0, 0, 1, 6, 14, 22, 19, 21, 24, 20, 26, 23, 25, 31, 38, 29, 21, 24, 27, 19, 11, 4],
  "topics": [
    { "label": "Cooking", "n": 96 },
    { "label": "Running", "n": 71 }
  ],
  "phases": [{ "when": "Jan to Mar", "what": "Mostly dinner plans and a stubborn sourdough starter" }],
  "stories": [
    {
      "title": "First half marathon",
      "big": "1:58",
      "lines": ["Started with a couch-to-10K plan in April", "Finished under two hours in September"]
    }
  ],
  "curveballs": ["Is a hot dog a sandwich", "Can you compost a pizza box"],
  "phrase": { "text": "ok one more thing", "note": "It was never one more thing." },
  "type": { "name": "Weeknight Tinkerer", "why": "Most of your chats ended with something built or fixed." }
}
```

- `months` holds 12 numbers starting with January, `weekdays` holds 7 starting with Monday, and `hours` holds 24 starting at midnight.
- `counted` says whether the numbers came from a real count. The prompt tells the AI to leave numbers out if it can't count them.
- `big` is the one headline number for a storyline, like a finish time. Leave it out if there isn't one.
- The site treats a story as untrusted text. It clips long strings, drops fields of the wrong shape, and never renders any of it as HTML.

To try a story by hand, tap "I already have my story" and paste it, or add it to the address URL-encoded after `#s=`.

## Run it locally

You need Node.js 20.9 or newer.

```bash
git clone https://github.com/jordanlawson1988/year-in-chats.git
cd year-in-chats
npm install
npm run dev
```

Open http://localhost:3000.

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the local dev server |
| `npm test` | Runs the unit tests |
| `npm run lint` | Runs ESLint |
| `npm run build` | Writes the static site to `out/` |

## Where things live

- `lib/prompt.ts` holds the prompt your AI runs and the link for each AI.
- `lib/chatExport.ts` reads a ChatGPT or Claude export and counts the year.
- `lib/story.ts` holds the story type and the code that cleans what comes back.
- `components/cards.tsx` turns a story into cards.
- `components/Deck.tsx` is the deck, with editing and image saving.
- `app/globals.css` holds the design tokens and all of the card styles.

`CLAUDE.md` has the full layout and the rules for working on the code.

## Status

This is an early beta. Known gaps:

- It has only been tested with hand-written stories. Real replies from each AI will need prompt tuning.
- Image saving is tested in desktop Chrome. iPhone Safari is next.
- Grok, Perplexity, Muse and Kimi are wired up but untested.
- The export reader is tested with small made-up files in the documented formats. A very large real export may be too much for a phone browser.
- ChatGPT and Gemini remember the gist of your past chats but can't list them, so their stories usually come without counts unless you load an export. Claude can page through past chats and count them.
- Text edits live in the page. A reload brings back the original story.

## Not affiliated

This project isn't affiliated with or endorsed by OpenAI, Anthropic, Google, xAI, Perplexity, Meta or Moonshot AI. ChatGPT, Claude, Gemini, Grok, Perplexity, Muse and Kimi are their trademarks.

Found a bug, or got a strange story back from your AI? Open an issue with the AI you used and what went wrong. Leave your story out of the issue unless you're happy for it to be public.

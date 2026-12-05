# Replies from real models

Each file is the whole reply a Claude model gave to the prompt in `lib/prompt.ts`, saved as it came. `tests/unit/replies.test.ts` reads every one of them.

The chat history behind them is made up. No real person's chats are in here. The models were run outside the Claude app, with the history handed to them as a file, so these test the prompt and the parser, not the app's own history tools.

| File | Model | What it could see | Prompt |
| --- | --- | --- | --- |
| `claude-haiku-counted-1.md` | Haiku | a dated list of 351 chats, and could run code | before tuning |
| `claude-opus-counted-1.md` | Opus | the same list, and could run code | before tuning |
| `claude-sonnet-memory-1.md` | Sonnet | a short saved memory, no code | before tuning |
| `claude-haiku-counted-2.md` | Haiku | the same list, and could run code | after tuning |
| `claude-sonnet-memory-2.md` | Sonnet | a short saved memory, no code | after tuning |
| `claude-haiku-nothing-2.md` | Haiku | nothing at all | after tuning |

The first round showed two problems. The headline figure (`big`) came back as a phrase too long for the card, and the first name was left out of the story. The prompt now asks for both plainly, and the second round shows the result.

A reply from another AI is welcome here. Take out anything personal first.

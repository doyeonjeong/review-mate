# Review Mate

Reviews with nothing made up. ([한국어](README.ko.md))

Add up to three photos. It asks five questions about what it sees, and writes a short review from your answers. Every sentence is tagged with the photo or answer it came from; tap one and the screen moves to that spot.

The page opens with a sample bakery story that works without any AI. The sample photos are AI-generated.

## How it keeps the promise

- The model must list a source for every sentence. The function drops sentences with no source or a source number that doesn't exist.
- A sentence based on photos alone may only say what is visible. Words about taste, price, waiting or opinions get it dropped.
- Numbers in a sentence must appear in the answer it cites.

These checks are a safety net, not proof. A model can still paraphrase too freely, and the spot it points at can be off. Read the review before you post it.

## Run it with your own key

Needs Node 20.6 or newer. No packages to install.

```sh
cp .env.example .env    # put your OpenRouter key in .env
node --env-file=.env dev.mjs
```

Open http://127.0.0.1:8787 (use that address, not `localhost`).

## Publish your copy

1. Fork this repository.
2. **Function:** import your fork into [Vercel](https://vercel.com). Set `OPENROUTER_API_KEY`, and `ALLOWED_ORIGINS` to the address of your page (for example `https://your-name.github.io`). The copy of the page that Vercel serves next to the function works without being listed.
3. **Page:** put your function's address in `config.js`, then turn on GitHub Pages for the repository.

**Set a daily spending limit on your OpenRouter key.** The function refuses oversized requests and rapid repeats, but its counter lives in memory and resets, so the key limit is what really protects your wallet.

## Privacy

Photos are shrunk in your browser (longest side 1024px, which also removes location data), sent to the function, and passed to the model through OpenRouter with `data_collection: "deny"`. The function stores nothing and logs no content.

## Inside

| Path | What it is |
|---|---|
| `index.html`, `app/`, `assets/` | The static page |
| `api/review.js` | The only server code. It does two things: ask questions, write the review |
| `config.js` | Address of the function |
| `dev.mjs` | Local server |

Model: `deepseek/deepseek-v4.1-flash`.

## License

Code: [MIT](LICENSE). Fonts are subsets of Gowun Batang and Gowun Dodum under the SIL Open Font License; see `assets/fonts/licenses`.

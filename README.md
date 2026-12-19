# TinyLesson

Turn complex study topics into interactive, step-by-step lessons compressed into ultra-lightweight URLs that load instantly even on 2G mobile connections.

## Why TinyLesson?

Students and educators face two bottlenecks when sharing study materials online:
1. **Slow connections & data caps:** Heavy PDFs, recorded lectures, and bloated apps stall on weak mobile networks.
2. **Passive walls of text:** Long notes stick better with progressive reveals, collapsible hints, and quick self-checks.

TinyLesson encodes structured lessons directly into the URL fragment (`#v1=...`) using client-side binary compression, so there is no backend server, database, or login wall.

## Key Features

- **Zero-backend speed:** Lessons unpack directly in the browser with no cold starts.
- **Client-side binary compression:** Uses `CompressionStream('deflate-raw')` and URL-safe Base64 encoding to shrink multi-step lessons.
- **Active recall blocks:** Supports step-by-step reveals, `HINT:` toggles, and `Q: ... | A: ...` self-check cards.
- **One-tap remixing:** Recipients can load a shared link back into the editor, tweak it, and generate a new URL.
- **Private & static:** Notes stay in the URL hash rather than a database, and the app can run on free static hosting.

## Architecture

```text
Creator Input
  -> Minimal JSON ({ t: title, s: steps[] })
  -> UTF-8 Byte Encoding (TextEncoder)
  -> Deflate Binary Compression (CompressionStream: 'deflate-raw')
  -> URL-Safe Base64 -> window.location.hash (#v1=...)

Recipient Opens Link
  -> Inflate Decompression (DecompressionStream: 'deflate-raw')
  -> Interactive Lesson UI

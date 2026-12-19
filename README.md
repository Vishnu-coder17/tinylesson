# TinyLesson

Turn complex study topics into interactive, step-by-step lessons compressed into ultra-lightweight URLs that load instantly even on 2G mobile connections.

⚡ **Try an Instant 1.5 KB Lesson:** [Dijkstra’s Shortest Path Algorithm](https://vishnu-coder17.github.io/tinylesson/#v1=dVVLb9tGEP4rX3VoJUQWkiZBACJGYCV2bCCpnchWDpEPY3JEbkXusrtDyewDyLG999JLb_1j_iXFLCnZzuNEkNzd-V4z-9tABsnglfl5FcTTzad_AmaF88JBcEZS4KDMnTdSVAmO3Qavz2Y4MjYLkIJxRCGufO8a4cF4EAbJx8FMuMajBOcF46XzjDPvrkquFvakotxYBmHDJi-EM-Se6gJuidSI4YDUWcup_rlq4R1lARsjBTKzXLJnKxBPay4hpuKAIWc596eF0QRTz5RJsXdkfBDMmHxaYDg9mo3gbNliuYNeK7l4tL4teaM8pPE23Hz62zrpPvf8xAl1JSe4p9VOnTsn5w15ssKcIWyljNWW3lUgBCEvxuawLmOIA6_Zt3BSsI_fxqCA0tlcn1SWuEsS5BnW2T3LOYlZ82Qw7iT_McGJNWKoNL-SGGcxPK3FVCZUWIcJTuzSWCPtaGFnCkEVphBMbhVMByJCIghbiYcjM0HIppwgsKB1jf8S_8MxyGZf0NBf25oY3vz57whXnFITlAsKWrP9QeCZ0oIzVa5CyzLBWzJWyFgQ3hq7d-aNStziXcNNPJTKDbUBtUlXUfDGrk0wmplYdmdqqKgsVf2VdRu7o6KCHZ_8dJ7gQ9Eic4pGQX21nLFBmDJNaEjJRqnUEq0UEEHWZQTrPbW9BhqUF1tbHic4VP_ec0nXvS_aGsesHrhlhLrL0Whhz1wdv6WlC4r-M3oXXY5ihrdYf1GsE7xxbgWSCNBIgNXIXDkfMJ_gJZVpU5JwAsubVyYI9qMmHy8u8aCP1_BijPlogpPlbtHzbtH8coymzkh4-4793Rq1v25CgTmMFfdVcOeFCQiqiAlI1ZkMi4FXVYzNF4O4SZOu_rxLMGvq2oW-2oFWezLuXqb68qhPne7SOdGpcqD5mKKg0BPC4wk-FCQoqK7ZBmwKtup4LNx11vBgjOnoBX7HQYKZsSnjCR7gMfbxDM9jJY3IHfLTS63z7Jb39Fu8v9vG4EkXt9eeOWvxwflVwDF7XthTLUhbc01A7eqas1ubv4zlONq7my7bZMfN7CuybKVsUbp0xRmMnWDad55Gw3NFpmv6LOcQW_HeSNnNmuHNX__h4WgM67BspPGMjEWHgBTeNXkBsl3DfxbSlGzsBdTeZU3k13Wj72dpaKre564JOXxzsJIpYZag_q5IXZwOmu4e7b3xOORJPhlv3d_H3tOtswfQ9PtuFqeuKTMIraL0905SU0PhjV2BbqUVDdEWIqjUi6ZFRV4VpoDFYGkslePFAFeeaaXyxtugM5xCaKq66371YcplWZHdO3I-2w6Z0W6UP01wbirG95jVlOo1WtUlXxtpF_YixBmEqbHk2xiOY6YaS-d3GsUROMeavZiUQ6R02Lmd9DNK__G1JoavxVO8cl3MkMXpcI7S5ZiP7k72KI4JXecoaUHlgtzZddjvmuA8mhw53GJPcDoczvEAh6Pdws_5JbG4LpkMLv_4Hw)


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


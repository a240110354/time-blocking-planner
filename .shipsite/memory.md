# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
_(none yet)_

## Product decisions
- 2026-12-29 · 可选 Google 登录须复用 AccountArea，免费版暂缓开放；仅绑定且真实授权验收通过并启用后展示。 — why: 桥接开启不代表客户端就绪；Google 登记桥接主机 /google/callback，而非本站接收桥接的 /api/auth/google/callback。 (from run_5258abfc-870)
- 2026-12-25 · Site domain chosen: time-block-planner.com (RDAP-verified unregistered; best keyword match for "time blocking planner"). Cloudflare zone added (pending, id ff4fffd595c8a750e091d893fedb37d7, SSL strict / Always HTTPS / TL — why: Owner request B1: find an unregistered keyword domain and set it as the site's domain; domain rule says bind only when the zone is active, so the URL var must wait for activation or production would 301 to a dead host. (from run_7f143b28-1d7)

## Open issues
_(none yet)_

## Lessons
- 2026-12-25 · 本站免费额度以 plans_catalog 与 backend-contract 为准：免费档完整工具 + 本机最多 3 套保存计划 + 3 个入门模板（Pro 100 套并云同步，Template Pack $9 一次性买 40+ 模板 PDF）；首页、定价、/api/pay/plan 三处数字一致。2025-12-25 的「免费零保存」旧条目与计划相悖，以计划为准。 — why: backend-contract.md（free capped 3 / pro 100，本地最多 3）与 content/home.json、content/pricing.json、plans_catalog 种子（free 3, pro 100, template_pack 3）四处互证一致；QA 按事实一致性阻断，数字必须同源。 (from run_ab44394d-70c)
- 2026-12-25 · 本站免费层是无注册无水印的浏览器工具、零保存计划；保存计划额度只属于付费档（Pro 100 套、Template Pack 3 套），任何页面不得把保存计划写给免费访客。 — why: 站点事实表是全站唯一数值来源；QA 以事实一致性阻断上线。 (from run_c0b443d7-3b0-design)

# Long-form Novel Agent Workbench

本地优先的长篇文本一致性检查与人工复核 MVP。它将长文本导入、结构分析、风险候选、短证据定位、人工状态和 JSON/CSV/HTML 导出串成可复跑闭环。

This repository contains candidate-owned source code and synthetic test data for a browser-local long-form writing review workbench. It does not upload manuscripts or call paid model APIs.

![Product concept](docs/product-concept.png)

## Product scope

- TXT import and chapter parsing
- character appearance and voice-pattern analysis
- repeated passage and setting-conflict candidates
- confidence/risk labels with short evidence snippets
- human review states and reviewer notes
- standalone JSON, CSV and HTML exports
- deterministic evaluation and performance scripts

The findings are review candidates, not semantic truth. Complex timelines, implicit foreshadowing and intentional repetition can still require human judgment.

## Evidence

- 48 anonymous synthetic labelled cases
- baseline F1: `0.840`
- improved F1: `0.979`
- 10 automated tests covering import, analysis and exports
- the bundled benchmark uses generated anonymous text only

## Run locally

```bash
pnpm install
pnpm dev --port 5173
```

Open `http://127.0.0.1:5173/`, then load the anonymous demo or import your own UTF-8 TXT file. Imported text stays in the browser session.

## Verify

```bash
pnpm lint
pnpm test
pnpm eval:baseline
pnpm eval:improved
pnpm benchmark
pnpm verify:exports
pnpm build
```

To benchmark a private local manuscript without copying its text into the report:

```bash
pnpm benchmark -- /absolute/path/to/manuscript.txt 20
```

Generated reports are written to `artifacts/`, which is excluded from Git.

## Privacy boundary

- no real manuscript is included;
- the labelled set is synthetic and anonymous;
- no credentials, employer code, user data or model weights are included;
- exports contain summaries, review state and short evidence snippets rather than a complete source copy.

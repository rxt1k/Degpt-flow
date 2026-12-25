# Degpt Flow — 1.2.0

A lightweight, dependency-free Chrome Manifest V3 side-panel extension. ChatGPT plans a project; DeepSeek implements it. Generated text files are validated and packaged as a ZIP with its own project directory.

## Install (Chrome 116+)

1. Extract the downloaded extension ZIP.
2. Visit `chrome://extensions` in desktop Chrome.
3. Enable **Developer mode** (top-right).
4. Select **Load unpacked**, then select the extracted **Degpt-Flow** folder containing `manifest.json`.
5. Pin Degpt Flow from the puzzle-piece menu. Click its icon to open the side panel.
6. Sign into chatgpt.com and chat.deepseek.com normally.

## Workflow

- Enter a project name, description and preferred technology.
- Start flow. ChatGPT opens in a new tab and receives the architecture prompt.
- Review and edit the plan if enabled, then send to DeepSeek. Disable review if you want the automatic handoff.
- Leave the AI tabs open. The extension waits for the explicit completion marker and stable text.
- Open **Project**, inspect or edit files, and download the complete ZIP. To refine an existing project, enter the requested changes and enable **Update existing project**. The previous files are preserved until the replacement parses successfully.
- **Activity** shows stage events. The local workspace persists when the panel closes.

## Recovery

If a site has changed its layout, requires authentication, blocks automation, or fails to produce the marker, use **Recovery options** or wait for the paused state. In v1.2, click **Choose message box**, then click the chat input on the AI page; the extension fills it and tries to send. **Retry this tab** repeats automatic detection without opening another chat. **Manual send + watch** copies the prompt and watches for a new response while you paste and send it yourself. **Capture latest reply** retrieves the latest detected completed assistant response; confirm it belongs to your current task. If automatic Send detection fails after typing, press Enter or click Send yourself. **Copy prompt** copies the exact prompt for the active stage. Submit it manually, copy the complete reply, then paste it into the extension and choose **Use response**. The project parser accepts the file markers requested by the build prompt or JSON in this format:

```json
{"files":[{"path":"index.html","content":"<!doctype html><title>Hello</title>"}]}
```

If the response is truncated, ask the AI for a compact but complete file package, then paste that response. Retry uses a fresh tab and may consume additional usage. Stop cancels extension tracking, not generation on the provider's website. Stop generation directly on the website if necessary.

## Privacy & limitations

- No API key, no backend, no analytics, no external library. The extension uses your signed-in website sessions.
- Your project details go to ChatGPT and DeepSeek; revisions also send your existing source to DeepSeek. Do not include secrets.
- Files and state are stored in local extension storage. Reset removes the local workspace, not AI chats or existing downloads.
- Browser automation is best-effort, not an official provider integration. Site changes, rate limits, authentication, and applicable provider terms still apply. No bypasses are implemented.
- Text projects only, 500 files / 20 MB. No binary assets or automatic execution/testing of generated project code.
- ZIP uses the standard uncompressed STORE method for dependency-free portability.
- The extension does not independently verify that AI-generated code is correct. Inspect it before running it.

## Verification

JavaScript syntax, the project parser, ZIP integrity, the updated composer/send detection with simulated DOM objects, and the background workflow with mocked Chrome APIs were checked. A live browser integration test could not be completed in the development environment. Automatic selectors must be validated on the real providers.

## v1.2 prompt length and navigation fixes

The Flow form has separate total input character limits for ChatGPT and DeepSeek (0 means unlimited; otherwise 300–1,000,000). The initial architect instructions are compact and request a brief sized for the DeepSeek budget. The final cap includes the file packaging instructions and any current source on a revision. If the generated brief would exceed the DeepSeek limit, review is required even when normal review is disabled; edit the brief or increase its cap. Nothing is silently truncated.

ChatGPT’s pending-home-input is treated as a temporary editor: the extension first waits for its hydrated composer. The flow checkpoints before clicking Send and reconnects to the current chat after navigation, without automatically re-sending. If Send is unconfirmed, the flow pauses. Use Reconnect / watch reply after manually sending, or Capture latest reply.

Validated with mocked Chrome APIs and parser/ZIP tests. Live Brave/Chrome provider pages still require user testing; browser website changes may require manual recovery.

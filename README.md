<div align="center">

<img src="./icons/128.png" width="100" alt="Degpt Flow Logo"/>

# DEGPT FLOW

### One Idea. Two AI Minds. One Complete Project.

**A browser-native AI orchestration extension that transforms your ideas into downloadable software projects.**

![Version](https://img.shields.io/badge/Version-1.3.0-D5F484?style=for-the-badge)
![Status](https://img.shields.io/badge/Status-Experimental-orange?style=for-the-badge)
![Manifest](https://img.shields.io/badge/Manifest-V3-blue?style=for-the-badge)
![API](https://img.shields.io/badge/API_Keys-Not_Required-success?style=for-the-badge)

[Overview](#-overview) •
[Features](#-features) •
[Installation](#-installation) •
[Architecture](#-architecture) •
[Usage](#-usage)

</div>

---

<img width="1920" height="953" alt="image" src="https://github.com/user-attachments/assets/3063bba7-64c4-4e0a-b931-6eff4463077a" />

<img width="1920" height="960" alt="image" src="https://github.com/user-attachments/assets/aeca351a-1e63-4773-97d5-44ef596a282f" />

<img width="1920" height="964" alt="image" src="https://github.com/user-attachments/assets/4acc92da-53fa-4084-be42-528e684a254a" />

<img width="630" height="957" alt="image" src="https://github.com/user-attachments/assets/8cadafd1-5153-4fe4-a2e1-9ba0ff1db85c" />


## ⚡ Overview

**Degpt Flow** is a browser extension that connects multiple AI platforms into a unified software development workflow.

Instead of manually switching between AI websites, engineering prompts, copying responses, and organizing generated code, Degpt Flow coordinates the process from a single browser side panel.

It combines the planning capabilities of **ChatGPT** with the code generation capabilities of **DeepSeek**.

| Platform | Responsibility |
| :--- | :--- |
| ChatGPT | Software architecture and prompt engineering |
| DeepSeek | Code generation and implementation |
| Degpt Flow | Browser automation, workflow orchestration and project packaging |

No separate API keys. No backend infrastructure. No external JavaScript dependencies.

---

## 🔄 How It Works

```mermaid
flowchart TD
    A[Your Project Idea] --> B[ChatGPT]
    B --> C[Technical Implementation Brief]
    C --> D{Review Required?}
    D -->|Yes| E[Review and Edit]
    D -->|No| F[DeepSeek]
    E --> F
    F --> G[Code Generation]
    G --> H[File Extraction]
    H --> I[Project Workspace]
    I --> J[Download ZIP]

    classDef green fill:#203b31,stroke:#93d3b0,color:#ffffff
    classDef blue fill:#222f49,stroke:#a1b6ff,color:#ffffff
    classDef lime fill:#d5f484,stroke:#a0bd58,color:#171312

    class B green
    class F blue
    class J lime
```

Degpt Flow acts as the bridge between both AI platforms, reducing repetitive manual interactions throughout the development process.

---

## 🚀 Features

### AI Orchestration

- Two-stage AI development pipeline.
- Automatic prompt generation.
- Automatic transfer between ChatGPT and DeepSeek.
- Optional architecture review.
- Customizable technology stack.
- Automatic handoff when review is not required.

### Browser Automation

- Automatic browser tab management.
- Intelligent message box detection.
- Automated prompt insertion.
- Response monitoring.
- Unique response completion markers.
- Navigation-aware workflow recovery.
- Protection against automatic duplicate submissions.

### Project Management

- Automatic file extraction.
- Nested project folder organization.
- Built-in source code editor.
- Individual file copying.
- Complete project ZIP export.
- Persistent local workspace.
- Existing project revision support.

### Workflow Controls

- Customizable prompt character limits.
- Real-time activity logs.
- Stop and retry controls.
- Manual message box selection.
- Manual response capture.
- Recovery options for interrupted workflows.

---

## 🎛️ Prompt Customization

Degpt Flow provides independent character budgets for both AI platforms.

| Setting | Recommended Value |
| :--- | :--- |
| ChatGPT Input | 500 Characters |
| DeepSeek Input | 2,000 Characters |
| Unlimited Mode | 0 |

Users can customize both limits according to their project requirements.

If the generated implementation brief exceeds the configured DeepSeek budget, Degpt Flow requests a review instead of silently truncating the prompt.

---

## 📦 Installation

### Supported Browsers

![Google Chrome](https://img.shields.io/badge/Google_Chrome-4285F4?style=for-the-badge&logo=googlechrome&logoColor=white)
![Brave](https://img.shields.io/badge/Brave-FB542B?style=for-the-badge&logo=brave&logoColor=white)

Designed for Chromium-based desktop browsers supporting Manifest V3 and the Side Panel API.

### Step 1 — Download

Download this repository as a ZIP file and extract it.

### Step 2 — Open Extensions

For Google Chrome:

```text
chrome://extensions
```

For Brave:

```text
brave://extensions
```

### Step 3 — Developer Mode

Enable **Developer mode** on the extensions page.

### Step 4 — Load Extension

Click **Load unpacked** and select the extracted directory containing:

```text
manifest.json
```

### Step 5 — Launch

Pin Degpt Flow to your browser toolbar and click its icon to open the side panel.

Make sure you are signed into both:

- https://chatgpt.com
- https://chat.deepseek.com

---

## 💻 Usage

1. Open the Degpt Flow extension.
2. Enter your project name.
3. Describe your project idea.
4. Select your preferred technology stack.
5. Configure your prompt character limits.
6. Click **Start Flow**.
7. ChatGPT generates the implementation brief.
8. DeepSeek receives the brief and generates the code.
9. Inspect the generated files in the project workspace.
10. Download the complete project as a ZIP archive.

> Enable automatic mode to reduce manual interactions between the two AI platforms.

---

## 📁 Example Generated Project

```text
orbit-dashboard/
│
├── index.html
│
├── css/
│   ├── style.css
│   └── responsive.css
│
├── js/
│   ├── app.js
│   ├── components.js
│   └── storage.js
│
└── README.md
```

The generated project structure depends on your requirements and the AI-generated implementation.

---

## 🛠️ Tech Stack

<div align="center">

![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)

![Chrome API](https://img.shields.io/badge/Chrome_Extension_API-4285F4?style=for-the-badge&logo=googlechrome&logoColor=white)
![Manifest V3](https://img.shields.io/badge/Manifest-V3-222222?style=for-the-badge)
![Browser Storage](https://img.shields.io/badge/Browser-Storage-purple?style=for-the-badge)

</div>

### Core Technologies

- JavaScript ES6+
- HTML5
- CSS3
- Chrome Extensions API
- Manifest V3
- Service Workers
- Content Scripts
- Browser Storage API
- Side Panel API
- Custom ZIP Generation

---

## 🏗️ Architecture

```text
Degpt-Flow/
│
├── manifest.json
├── background.js
├── bridge.js
├── core.js
│
├── panel.html
├── panel.css
├── panel.js
│
├── icons/
│   ├── 16.png
│   ├── 32.png
│   ├── 48.png
│   └── 128.png
│
└── README.md
```

| Component | Responsibility |
| :--- | :--- |
| `manifest.json` | Extension configuration and permissions |
| `background.js` | Workflow orchestration and tab management |
| `bridge.js` | AI website interaction and response detection |
| `core.js` | Prompt generation, file parsing, validation and ZIP creation |
| `panel.html` | Extension interface |
| `panel.css` | Visual design and layout |
| `panel.js` | User interaction and workspace management |

---

## 🔐 Privacy

Degpt Flow is designed without a separate backend infrastructure.

- No separate API key storage.
- No analytics or tracking implemented.
- Project files are stored locally within the extension.
- Generated code is not automatically executed.
- Browser interaction is limited to supported AI platforms.
- Prompts and project context are transmitted to ChatGPT and DeepSeek through your browser sessions.

Users should never include passwords, private tokens, API credentials, or sensitive information in their project prompts.

---

## 🧩 Troubleshooting

AI website interfaces may change, causing browser automation to require manual intervention.

Degpt Flow includes built-in recovery tools:

| Issue | Recovery Option |
| :--- | :--- |
| Message box not detected | Choose message box |
| Prompt not submitted | Manual send + watch |
| Response not captured | Capture reply now |
| Navigation interrupted | Reconnect / watch reply |
| Unsupported response format | Paste response manually |
| Character limit exceeded | Edit brief or increase limit |

---

## 📈 Development Roadmap

### Current Implementation

- [x] ChatGPT integration
- [x] DeepSeek integration
- [x] Two-stage AI orchestration
- [x] Project file extraction
- [x] ZIP generation
- [x] Custom character limits
- [x] Built-in source code editor
- [x] Persistent workspace
- [x] Activity monitoring
- [x] Workflow recovery
- [x] Unique response completion markers

### Planned Improvements

- [ ] Multi-model AI orchestration
- [ ] Gemini and Claude integration
- [ ] Automated code review
- [ ] Iterative bug fixing
- [ ] GitHub repository integration
- [ ] Live project preview
- [ ] Project version history
- [ ] Local directory synchronization
- [ ] Improved cross-browser compatibility
- [ ] Full end-to-end integration testing

---

## ⚠️ Development Status

Degpt Flow is currently an experimental project under active development.

Core workflow logic, file parsing, ZIP generation, character budgets, and simulated response capture have been tested. Live browser automation may require manual recovery as AI platforms update their interfaces.

Generated source code should always be reviewed and tested before execution.

Degpt Flow respects the usage limits and applicable terms of the connected AI platforms.

---

## 🤝 Contributing

Contributions, feature suggestions, and bug reports are welcome.

If you encounter an issue, please include:

- Browser version.
- Extension version.
- Relevant activity logs.
- Steps to reproduce the issue.

Remove sensitive information before submitting public reports.

---

## 👨‍💻 Developer

<div align="center">

### Ritik Sharma

**Building tools that transform ideas into reality.**

[![GitHub](https://img.shields.io/badge/GitHub-rxt1k-181717?style=for-the-badge&logo=github)](https://github.com/rxt1k)

</div>

---

<div align="center">

### Imagine it. Architect it. Build it.

**DEGPT FLOW**

If you find this project interesting, consider giving it a ⭐

<sub>
Degpt Flow is an independent project and is not officially affiliated
with OpenAI, DeepSeek, Google, or Brave.
</sub>

</div>

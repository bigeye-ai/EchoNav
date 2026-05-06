# EchoNav 🌊

[English](#english) | [简体中文](#chinese)

---

<a name="english"></a>
## English

**EchoNav** is a minimalist AI-powered tool that transforms your audio insights into elegant, text-focused videos inspired by the "Naval Ravikant" aesthetic. It synchronizes every word with your voice for maximum impact on social media.

### ✨ Features
- **Audio-to-Video**: Turn MP3/M4A into synchronized text videos.
- **AI Transcription**: Automatic word-level timestamping using Gemini or OpenAI.
- **Local-First (Optional)**: Support for local models like Qwen-Audio via Ollama for 100% privacy and zero cost.
- **Minimalist Design**: Built with Space Grotesk, glassmorphism, and a focus on clarity.
- **High-Quality Export**: Native WebM export directly from your browser.

### 🚀 Getting Started

#### 1. Setup Local Models (Free & Private)
We recommend **Qwen2-Audio** running on **Ollama**:
- **Download Ollama**: [ollama.com](https://ollama.com)
- **Pull Model**: `ollama run qwen2-audio`
- **Config**: Ensure Ollama is running at `http://localhost:11434`.

#### 2. Configuration
Create a `.env` file from `.env.example`:

**For Local Qwen/OpenAI:**
```env
VITE_TRANSCRIPTION_PROVIDER="openai_compatible"
VITE_CUSTOM_API_BASE_URL="http://localhost:11434/v1"
VITE_CUSTOM_MODEL_NAME="qwen2-audio"
VITE_CUSTOM_API_KEY="ollama"
```

**For Google Gemini:**
```env
VITE_TRANSCRIPTION_PROVIDER="gemini"
VITE_GEMINI_API_KEY="YOUR_KEY"
```

#### 3. Installation
```bash
npm install
npm run dev
```

---

<a name="chinese"></a>
## 简体中文

**EchoNav** 是一款极简主义 AI 工具，能将你的语音感悟转化为具有“内瓦尔（Naval Ravikant）”风格的文字视频。它能实现词级同步，非常适合制作社交媒体短片。

### ✨ 核心功能
- **语音转视频**: 将 MP3/M4A 音频瞬间变为同步文字动态视频。
- **AI 智能识别**: 使用高性能模型（Gemini/GPT）自动提取词级时间戳。
- **支持本地大模型**: 支持通过 Ollama 运行 Qwen-Audio 等模型，实现完全免费与隐私保护。
- **极简美学**: 采用 Space Grotesk 字体与磨砂玻璃质感设计。
- **高清导出**: 浏览器原生支持 WebM 高清视频捕获。

### 🚀 快速开始

#### 1. 设置本地模型 (推荐)
如果你希望免费运行，建议使用 **Ollama** 搭载 **Qwen2-Audio**:
- **安装 Ollama**: 从 [ollama.com](https://ollama.com) 下载。
- **下载模型**: 终端运行 `ollama run qwen2-audio`。
- **服务地址**: 确保后台运行在 `http://localhost:11434`。

#### 2. 环境配置
将 `.env.example` 复制一份命名为 `.env`：

**使用本地 Qwen 或 OpenAI:**
```env
VITE_TRANSCRIPTION_PROVIDER="openai_compatible"
VITE_CUSTOM_API_BASE_URL="http://localhost:11434/v1" # 或 OpenAI 地址
VITE_CUSTOM_MODEL_NAME="qwen2-audio"                # 或 gpt-4o-audio-preview
VITE_CUSTOM_API_KEY="ollama"                         # 填入 Key
```

**使用在线 Google Gemini:**
```env
VITE_TRANSCRIPTION_PROVIDER="gemini"
VITE_GEMINI_API_KEY="你的API密钥"
```

#### 3. 运行项目
```bash
npm install
npm run dev
```

### 🛠 技术栈
- **React 19 + TypeScript**
- **Tailwind CSS 4 + Framer Motion**
- **Web Audio API + MediaRecorder**

### ⚠️ 注意事项
- **关于导出**: 导出过程中请勿关闭或刷新页面，录制结束后会自动触发 WebM 下载。
- **AI 消耗**: 云端模型（Gemini/OpenAI）会消耗 API Token；本地模型完全免费。

---
&copy; 2026 EchoNav Project. Inspired by Minimalist Philosophy.

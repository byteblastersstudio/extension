# Duneworks AI Chrome Extension

Duneworks AI is a Chrome extension with a sidebar, built using TypeScript, Webpack, and Vite. This project includes features such as AI-powered chat assistance, integration with monitoring services, and incident management.

## Prerequisites

Before getting started, ensure you have the following installed on your system:

- [Node.js](https://nodejs.org/) (version 14 or above)
- [npm](https://www.npmjs.com/) (Node package manager)

## Local Development Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Create a `.env` file in the extension directory:

```bash
cat > .env << 'EOF'
Backend_URL=http://localhost:3000
LLM_Backend_URL=http://localhost:8000
Client_Id_google=1051383338234-saiu0ov467c8426ghl592h8n0kpg5nau.apps.googleusercontent.com
Client_Id_m365=f64d0327-6f21-45e1-9283-04228e58ee23
M365_Tenant_Id=common
EOF
```

### 3. Build the Extension

```bash
npm run build
```

The build command will create the output in the `dist` folder.

## Load the Extension into Chrome

1. Open Chrome and navigate to `chrome://extensions/`
2. Enable **Developer mode** in the top-right corner
3. Click **Load unpacked**
4. Select the `dist` folder inside your project directory
5. Copy your **Extension ID** (looks like: `abcdefghijklmnopqrstuvwxyz123456`)

## Configure Google OAuth (First Time Only)

After loading the extension, you need to configure the OAuth redirect URI:

1. **Get Extension ID**: Copy from `chrome://extensions/` under your extension
2. **Add Redirect URI**:
   - Go to [Google Cloud Console - Credentials](https://console.cloud.google.com/apis/credentials)
   - Find OAuth Client ID: `1051383338234-saiu0ov467c8426ghl592h8n0kpg5nau`
   - Click **Edit** (pencil icon)
   - Under **Authorized redirect URIs**, click **ADD URI**
   - Add: `https://YOUR_EXTENSION_ID.chromiumapp.org/`
     - Replace `YOUR_EXTENSION_ID` with your actual extension ID
   - Click **SAVE**

3. **Reload Extension**:
   - Go back to `chrome://extensions/`
   - Click the reload button (🔄) on Duneworks AI extension

## Local Backend Services

The extension requires local backend and chatbot services:

### 1. Start Backend Service
```bash
cd apps/backend
docker-compose up -d
```

### 2. Configure Chatbot Environment

Before starting the chatbot, you need to get a GROQ API key for LLM functionality:

1. **Get GROQ API Key**:
   - Visit [GROQ Console](https://console.groq.com/)
   - Sign up / Login
   - Create an API key
   - Copy the key (starts with `gsk_`)

2. **Create Chatbot .env File**:
```bash
cd apps/chatbot
cat > .env << 'EOF'
GROQ_API_KEY=your_groq_api_key_here
EOF
```

3. **Start Chatbot Service**:
```bash
docker-compose up -d
```

### 3. Verify Services

```bash
curl http://localhost:3000/health  # Backend should return {"status":"healthy"}
curl http://localhost:8000/         # Chatbot should return {"message":"ChatBot API is running"}
```

## Development

### Build for Development
```bash
npm run dev  # Watches for changes and rebuilds
```

### Linting
```bash
npm run lint
```

## Troubleshooting

**Authentication Error: "redirect_uri_mismatch"**
- Ensure you've added the extension's redirect URI to Google OAuth settings
- Format: `https://YOUR_EXTENSION_ID.chromiumapp.org/`

**Backend Connection Failed**
- Verify backend is running: `curl http://localhost:3000/health`
- Check CORS is configured to allow `chrome-extension://` origins

**Chat Not Working**
- Verify chatbot is running: `curl http://localhost:8000/`
- Check that GROQ_API_KEY is set in chatbot `.env` file
  - Recreate container after adding key: `cd apps/chatbot && docker-compose up -d --force-recreate`
- Verify database tables exist (chats, messages, debug_logs)
- Check chatbot logs: `docker logs ai_app_container`

**"RAG prerequisites missing: LLM unavailable"**
- GROQ_API_KEY not loaded in chatbot container
- Solution: Recreate container (not restart): `cd apps/chatbot && docker-compose up -d --force-recreate`

**Extension Console Logs**
- Right-click extension panel → Inspect → Console tab
- Check Background Service Worker: `chrome://extensions/` → Service worker link

## Features

1. **AI-Powered Chat Assistant**
   - Context-aware assistance for incident troubleshooting
   - RAG-based knowledge retrieval
   - Real-time streaming responses

2. **Incident Monitoring**
   - Automatic incident detection and tracking
   - Priority-based filtering
   - Integration with monitoring services

3. **Authentication**
   - Google OAuth integration
   - Microsoft 365 OAuth support
   - Secure token management

4. **Service Integrations**
   - AWS CloudWatch Logs
   - Datadog
   - PagerDuty
   - Jira

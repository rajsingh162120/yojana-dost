# 🌾 Yojana Dost — Bolun Bagha, Yojana Milva

**Voice-first Marathi/Hindi government welfare scheme discovery & document checklist assistant for rural citizens (starting with Parner Taluka, Maharashtra).**

## Why Yojana Dost?
Millions of rural families miss out on government schemes (PM Kisan, Ladki Bahin, PMAY-Gramin, Scholarships, Health Insurance) or pay middlemen Rs. 300–500 just to find out what they qualify for and which papers to bring to the Talathi / Gram Panchayat office.

**Yojana Dost** lets citizens simply speak in Marathi (`mr-IN`), Hindi (`hi-IN`), or English (`en-IN`), hears back eligible schemes aloud, and gives an interactive **Document Checklist** + **Exact Office & Timing**.

## Quick Start (Docker — One Command)
```bash
docker compose up --build
```
Then open **http://localhost:3000** in Google Chrome (for full Web Speech API voice support).

## Local Run (Without Docker)
```bash
python -m http.server 3000
```
Open **http://localhost:3000**.

## Environment Variables & Zero-Key Architecture
- **No `.env` file or secret API keys required.**
- See `.env.example` for optional placeholders.
- Uses the browser's free **Web Speech API** (`SpeechRecognition` + `speechSynthesis`) plus a **deterministic rule engine** (`schemes.js`) and **manual fallback controls + one-click sample voice chips** so it works everywhere at **Rs. 0 running cost**.

## Project Files
- `index.html` — Voice-first mobile-friendly UI + manual fallback & checklist
- `styles.css` — High-contrast rural-accessible styling
- `schemes.js` — Maharashtra & Central scheme eligibility rules & office guidance
- `app.js` — Marathi/Hinglish speech transcript parser, TTS speaker, and persistent checklist
- `Dockerfile`, `nginx.conf`, `docker-compose.yml` — Single-command container setup on port `3000`

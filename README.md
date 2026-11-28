# 💍 Nafisa & AbdulAzeez — Bachelor's Night Multiplayer Arena

> **Created by SHITTU QUADRI ADESHINA in felicitation with the Groom, AbdulAzeez**

An interactive, mobile-first multiplayer party game built for **AbdulAzeez & Nafisa's Bachelor's Night** so friends of the groom can connect directly from their personal phones via **QR Code** or **6-character Room Code** and play live together.

---

## 🎮 4-Round Party Experience

1. **⚡ Round 1: Groom & Marriage Trivia Showdown**  
   Fast-paced timed multiple-choice trivia with speed bonuses and answer-streak multipliers.
2. **🎯 Round 2: Who's Most Likely To? (Groomsmen Vote)**  
   Secret live voting among everyone in the room (plus AbdulAzeez) with animated vote breakdown charts.
3. **👑 Round 3: Groom's Hot Seat**  
   AbdulAzeez locks in his real answer secretly (from his own phone as *The Groom* or via the Host secret pad), while friends compete to guess what he picked (`+1,000 pts` per match!).
4. **💍 Round 4: Felicitations & Barakah Wall + Grand Podium**  
   Friends send prayers, marriage wisdom, and funny blessings live from their phones, react with emojis (`❤️ 🔥 🤲 😂`), celebrate the Top 3 Podium & Superlative Awards, and download an HTML **Keepsake Tribute**!

---

## 📱 Triple-Mode Networking (Works on GitHub Pages & Node Servers!)

- **Supabase Realtime Cloud Sync (Automatic on GitHub Pages)**: When hosted statically on **GitHub Pages** (`username.github.io/repo/`), the app automatically connects over HTTPS/WSS (`Supabase Realtime + na_game_rooms` / `na_game_events`) so every friend's phone on any mobile network syncs reliably without needing a backend server!
- **Live Node.js + WebSocket Server (`server/index.mjs`)**: Runs automatically when hosted on Render, Railway, Docker, or a party Wi-Fi laptop.
- **WebRTC P2P Fallback (`PeerJS`)**: Available via `?mode=p2p` if needed offline from external DBs.

---

## 🚀 Push to GitHub & Host Online

### 1. Push this repository to GitHub
```bash
git init -b main
git add .
git commit -m "Bachelor's Night Game for Nafisa & AbdulAzeez by Shittu Quadri Adeshina"
git remote add origin https://github.com/<YOUR_USERNAME>/nafisa-abdulazeez-bachelors-night.git
git push -u origin main
```

### 2A. Option A — Free Hosting on GitHub Pages (Recommended!)
1. In your GitHub repository, open **Settings → Pages**.
2. Under **Build and deployment → Source**, choose **GitHub Actions**.
3. The included workflow `.github/workflows/deploy-pages.yml` automatically builds and publishes your app to `https://<YOUR_USERNAME>.github.io/<REPO_NAME>/`.
4. Friends simply scan the QR code on their phones — sync runs over **Supabase Realtime** automatically!

### 2B. Option B — Full Node WebSocket Server Hosting (Render / Railway / Local Wi-Fi)
- **Render**: Connect your GitHub repo on [Render](https://render.com) — `render.yaml` is already configured!
- **Party Laptop (Local Wi-Fi)**:
  ```bash
  npm install
  npm run preview
  ```

---

## 🧪 Development & Testing
```bash
npm install
npm run test:engine   # Run game engine unit tests
npm run dev           # Start backend + Vite dev server
npm run preview       # Build frontend + start unified production server
```

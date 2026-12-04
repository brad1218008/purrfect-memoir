# 🏠 小主機部署指南（Docker Compose ＋ Cloudflare Tunnel ＋ Nextcloud 自動備份）

這份指南專為你的小主機環境整理，大約 **5 分鐘** 即可上線 `https://card.你的網域.com` 並串好 Nextcloud 自動歸檔！

---

## 第一步：在 Nextcloud 產生一組「應用程式密碼」

1. 登入你的 Nextcloud，點擊右上角頭像 → **「個人設定 (Personal settings)」** → 左側 **「安全性 (Security)」**。
2. 滑到最下方 **「裝置與工作階段 (Devices & sessions)」**。
3. 輸入名稱（例如 `purrfect-memoir`），點擊 **「建立新應用程式密碼 (Create new app password)」**，複製產生的密碼（格式如 `xxxxx-xxxxx-xxxxx-xxxxx`）。

> 💡 使用應用程式密碼不但支援開啟兩步驟驗證（2FA）的 Nextcloud 帳號，未來也隨時能單獨撤銷，不會暴露主密碼。

---

## 第二步：在小主機設定 `.env` 並啟動容器

將專案放上你的小主機後，在專案目錄執行：

```bash
cp .env.example .env
nano .env
```

填入你的網域與 Nextcloud 資訊：

```env
PUBLIC_BASE_URL=https://card.yourdomain.com
PORT=3210

NEXTCLOUD_URL=https://cloud.yourdomain.com
NEXTCLOUD_USERNAME=你的Nextcloud帳號
NEXTCLOUD_APP_PASSWORD=剛剛複製的應用程式密碼
NEXTCLOUD_BASE_DIR=/Birthday-Memoirs
```

接著一行指令建置並背景啟動（容器待機僅佔用約 `45MB` 記憶體）：

```bash
docker compose up -d --build
```

---

## 第三步：在 Cloudflare Tunnel 綁定專屬子網域

打開 [Cloudflare Zero Trust Dashboard](https://one.dash.cloudflare.com/) → **Networks** → **Tunnels** → 選擇你小主機正在跑的 Tunnel → **Public Hostname** → **Add a public hostname**：

- **Subdomain**：`card`（或 `gift`、`1207` 等你喜歡的名字）
- **Domain**：選擇你的網域
- **Service Type**：`HTTP`
- **URL**：
  - 若你的 `cloudflared` 直接裝在小主機系統上：填 `localhost:3210`（或 `127.0.0.1:3210`）
  - 若你的 `cloudflared` 跑在另一個 Docker 容器且沒共用網路：填小主機區網 IP `192.168.x.x:3210` 或 `host.docker.internal:3210`

儲存後，Cloudflare 會自動配發免費 HTTPS 憑證，立即可開啟 `https://card.yourdomain.com`！

> ⚡ **大影片上傳免設定**：本系統已內建 **18MB 自動分片續傳機制**，完全避開 Cloudflare 免費版單次 HTTP 請求 100MB 的上傳上限，即使直接從手機或電腦上傳數百 MB 的 iPhone 高畫質 `.mov` / `.mp4` 影片也能順暢跑完！

---

## 第四步：驗證 Nextcloud 連線與正式製作卡片

1. 打開 `https://card.yourdomain.com`，滑到 **STEP 6**，會看到：
   `☁️ Nextcloud 自動歸檔已就緒（目標目錄：/Birthday-Memoirs）`
2. 點擊右側 **「🔍 測試 Nextcloud 連線」**，顯示 **「✅ WebDAV 連線正常」** 即代表串接成功！
3. 上傳照片、影片、信件與禮物並產生連結後：
   - 公開連結預設會在小主機保留 **30 天**（到期自動清理公開檔案）。
   - 當你在發佈視窗點擊 **「♾️ 立即蓋上永恆封蠟」**（或是 12/7 老婆在手機上輸入 `MEOW-1207` 解鎖永久封蠟）時，系統會**自動在你的 Nextcloud 建立專屬紀念資料夾**（例如 `/Birthday-Memoirs/2026-12-07-xxx-最親愛的老婆/`），裡面完整存好：
     - `最親愛的老婆-生日時光膠囊-永久離線版.html`（點開就能完整播放動畫、音樂、照片與影片！）
     - `信件與禮物紀錄.txt`（在 Nextcloud App 內可直接閱讀的純文字信件與兌換券紀錄）
     - `photos/`（所有原始照片檔）
     - `video/`（原始高畫質生日影片檔）
     - `card-metadata.json`（完整結構化備份）

---

## 🛡️（加分選配）用 Cloudflare Access 保護「製作工坊首頁」，只公開 `/c/*` 卡片頁！

如果你目前只想讓**你自己**能製作卡片，而收到連結的人（老婆）不用登入就能直接看卡片：
1. 在 Cloudflare Zero Trust → **Access** → **Applications** 新增一個 Self-hosted App：
   - Application Domain：`card.yourdomain.com`（保護全站或首頁）
2. 再新增一個 Bypass Application（或設定 Path 規則）：
   - 讓路徑 `/c/*`、`/api/cards/*`、`/media/*`、`/assets/*`、`/styles/*`、`/js/*` 設為 **Bypass (Everyone)**，而只針對根目錄製作頁或 `/api/uploads` 要求你的 Email OTP 驗證！
   - （或者先不用設 Access，做完老婆的卡片後隨時想關就關，超彈性！）

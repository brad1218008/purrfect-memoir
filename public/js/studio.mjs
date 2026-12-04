import { THEMES } from "./themes.mjs";
import { mountBirthdayCard } from "./card-engine.mjs";
import { createMusicBox } from "./audio-box.mjs";
import { PRESET_ROLES, buildPresetPayload, getTodayDateParts } from "./presets.mjs";

const state = {
  presetId: "wife",
  themeId: "our-two-cats",
  photos: [], // { uid, localUrl, stagingId, uploading, progress, caption, dateTag }
  video: null, // { localUrl, stagingId, uploading, progress, name, caption }
  giftImage: null, // { localUrl, stagingId, uploading }
  vouchers: []
};

const studioAudio = createMusicBox();
let audioPreviewPlaying = false;
let previewInstance = null;
let mobilePreviewInstance = null;
let previewDebounce = null;

// Compress large photos client-side to Retina 1600px JPEG for snappy mobile loading
async function optimizeImageFile(file) {
  if (!file.type.startsWith("image/") || file.type === "image/gif" || file.size < 450 * 1024) {
    return file;
  }
  return new Promise((resolve) => {
    const img = new Image();
    const objUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objUrl);
      const maxDim = 1600;
      let { width, height } = img;
      if (width <= maxDim && height <= maxDim && file.size < 1.2 * 1024 * 1024) {
        resolve(file);
        return;
      }
      const scale = Math.min(maxDim / width, maxDim / height, 1);
      width = Math.round(width * scale);
      height = Math.round(height * scale);
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            resolve(file);
            return;
          }
          const baseName = file.name.replace(/\.[^.]+$/, "");
          resolve(new File([blob], `${baseName}.jpg`, { type: "image/jpeg" }));
        },
        "image/jpeg",
        0.86
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objUrl);
      resolve(file);
    };
    img.src = objUrl;
  });
}

// Chunked upload (18MB slices)
async function uploadFileWithProgress(file, onProgress) {
  const CHUNK_SIZE = 18 * 1024 * 1024;
  if (file.size <= CHUNK_SIZE) {
    return sendSingleUploadSlice(file, file.name, file.type, null, 0, 1, onProgress);
  }

  const totalChunks = Math.ceil(file.size / CHUNK_SIZE);
  const uploadId = (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2)).replace(/[^a-zA-Z0-9_-]/g, "");
  let lastResponse = null;

  for (let idx = 0; idx < totalChunks; idx++) {
    const start = idx * CHUNK_SIZE;
    const end = Math.min(file.size, start + CHUNK_SIZE);
    const slice = file.slice(start, end, file.type || "application/octet-stream");

    lastResponse = await sendSingleUploadSlice(
      slice,
      file.name,
      file.type,
      uploadId,
      idx,
      totalChunks,
      (slicePct) => {
        if (onProgress) {
          const overall = Math.round(((idx + slicePct / 100) / totalChunks) * 100);
          onProgress(Math.min(99, overall));
        }
      }
    );
  }

  if (onProgress) onProgress(100);
  return lastResponse;
}

function sendSingleUploadSlice(blob, fileName, mimeType, uploadId, chunkIdx, totalChunks, onSliceProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/uploads");
    xhr.setRequestHeader("X-File-Name", encodeURIComponent(fileName || "media.bin"));
    xhr.setRequestHeader("Content-Type", mimeType || "application/octet-stream");
    if (uploadId && totalChunks > 1) {
      xhr.setRequestHeader("X-Upload-Id", uploadId);
      xhr.setRequestHeader("X-Chunk-Index", String(chunkIdx));
      xhr.setRequestHeader("X-Total-Chunks", String(totalChunks));
    }

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && onSliceProgress) {
        onSliceProgress(Math.round((ev.loaded / ev.total) * 100));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(JSON.parse(xhr.responseText));
        } catch (err) {
          reject(err);
        }
      } else {
        reject(new Error(`上傳失敗 (${xhr.status})`));
      }
    };
    xhr.onerror = () => reject(new Error("網路連線中斷，上傳失敗"));
    xhr.send(blob);
  });
}

function collectDraftPayload() {
  const getVal = (id) => document.getElementById(id)?.value ?? "";
  const revealRadio = document.querySelector('input[name="giftRevealStyle"]:checked');

  return {
    presetId: state.presetId || "custom",
    themeId: state.themeId,
    recipientName: getVal("recipientName").trim() || "最親愛的你",
    senderName: getVal("senderName").trim() || "最愛你的人",
    celebrationDate: getVal("celebrationDate").trim() || getTodayDateParts().dotDate,
    headline: getVal("headline").trim(),
    subtitle: getVal("subtitle").trim(),
    musicStyle: getVal("musicStyle") || "music-box",
    candleWishText: getVal("candleWishText").trim(),
    passcodeHint: getVal("passcodeHint").trim(),
    photos: state.photos.map((p) => ({
      url: p.localUrl,
      stagingId: p.stagingId,
      caption: p.caption || "",
      dateTag: p.dateTag || ""
    })),
    video: state.video
      ? {
          url: state.video.localUrl,
          stagingId: state.video.stagingId,
          caption: getVal("videoCaption").trim()
        }
      : null,
    letterBody: getVal("letterBody"),
    letterPs: getVal("letterPs").trim(),
    giftRevealStyle: revealRadio ? revealRadio.value : "unbox",
    mainGift: {
      badgeText: "🎁 BIRTHDAY SURPRISE",
      title: getVal("giftTitle").trim(),
      description: getVal("giftDesc").trim(),
      clueOrUrl: getVal("giftClue").trim(),
      imageUrl: state.giftImage ? state.giftImage.localUrl : "",
      stagingId: state.giftImage ? state.giftImage.stagingId : ""
    },
    vouchers: state.vouchers.map((v) => ({
      icon: v.icon || "🐾",
      title: v.title || "",
      note: v.note || ""
    }))
  };
}

let previewUnlocks = { candle: false, polaroid: false, video: false, letter: false, gift: false };

function refreshLivePreview({ resetScroll = false } = {}) {
  const viewport = document.getElementById("livePreviewViewport");
  if (!viewport) return;
  const prevScroll = resetScroll ? 0 : viewport.scrollTop;
  const skipEnvelope = document.getElementById("skipEnvelopeToggle")?.checked ?? true;
  if (previewInstance) previewInstance.destroy();
  previewInstance = mountBirthdayCard(
    viewport,
    {
      slug: "",
      payload: collectDraftPayload(),
      expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000,
      isPermanent: false
    },
    {
      embedded: true,
      skipEnvelope,
      initialUnlocks: previewUnlocks,
      onUnlockProgress: (nextUnlocks) => {
        previewUnlocks = nextUnlocks;
      }
    }
  );
  if (prevScroll > 0) {
    viewport.scrollTop = prevScroll;
  }
}

function schedulePreviewRefresh() {
  clearTimeout(previewDebounce);
  previewDebounce = setTimeout(refreshLivePreview, 240);
}

// 0. Quick Role Preset Bar (老婆 / 老公 / 爸爸 / 媽媽 / 朋友)
function renderPresetRoleBar() {
  const bar = document.getElementById("presetRoleBar");
  if (!bar) return;
  bar.innerHTML = "";
  PRESET_ROLES.forEach((role) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `st-preset-chip ${state.presetId === role.id ? "active" : ""}`;
    btn.innerHTML = `<span>${role.icon}</span><span>${role.label}</span>`;
    btn.addEventListener("click", () => applyPresetRole(role.id, { announce: true }));
    bar.appendChild(btn);
  });
}

function applyPresetRole(roleId, { announce = false } = {}) {
  const { presetId, foreverCode, payload } = buildPresetPayload(roleId, {
    now: new Date(),
    includeDemoPhotos: false
  });
  state.presetId = presetId;
  state.themeId = payload.themeId;
  state.vouchers = payload.vouchers.map((v) => ({ ...v }));

  const setVal = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.value = val ?? "";
  };

  setVal("musicStyle", payload.musicStyle);
  setVal("recipientName", payload.recipientName);
  setVal("senderName", payload.senderName);
  setVal("celebrationDate", payload.celebrationDate);
  setVal("headline", payload.headline);
  setVal("subtitle", payload.subtitle);
  setVal("candleWishText", payload.candleWishText);
  setVal("letterBody", payload.letterBody);
  setVal("letterPs", payload.letterPs);
  setVal("giftTitle", payload.mainGift.title);
  setVal("giftClue", payload.mainGift.clueOrUrl);
  setVal("giftDesc", payload.mainGift.description);
  setVal("foreverCode", foreverCode);

  const radio = document.querySelector(`input[name="giftRevealStyle"][value="${payload.giftRevealStyle}"]`);
  if (radio) radio.checked = true;

  renderPresetRoleBar();
  renderThemePicker();
  renderVouchers();
  previewUnlocks = { candle: false, polaroid: false, video: false, letter: false, gift: false };
  refreshLivePreview({ resetScroll: true });

  if (announce) {
    const roleObj = PRESET_ROLES.find((r) => r.id === presetId);
    const hintEl = document.getElementById("presetAppliedHint");
    if (hintEl && roleObj) {
      hintEl.textContent = `✅ 已套用「${roleObj.label}」範本（可自由修改）`;
    }
  }
}

// 1. Render Theme Picker
function renderThemePicker() {
  const grid = document.getElementById("themePickerGrid");
  grid.innerHTML = "";
  Object.values(THEMES).forEach((t) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `st-theme-option ${state.themeId === t.id ? "active" : ""}`;
    btn.innerHTML = `
      <img class="st-theme-thumb" src="${t.assets.hero}" alt="${t.name}" />
      <div class="st-theme-meta">
        <div style="font-size:11px;color:var(--st-accent);font-weight:700;">${t.badge}</div>
        <div class="st-theme-name">${t.name}</div>
        <div class="st-theme-sub">${t.subtitle}</div>
      </div>
    `;
    btn.addEventListener("click", () => {
      state.themeId = t.id;
      renderThemePicker();
      refreshLivePreview();
    });
    grid.appendChild(btn);
  });
}

// 2. Render Photos List
function renderPhotoList() {
  const listEl = document.getElementById("photoList");
  listEl.innerHTML = "";
  state.photos.forEach((p, idx) => {
    const row = document.createElement("div");
    row.className = "st-photo-item";
    row.innerHTML = `
      <img src="${p.localUrl}" alt="Photo ${idx + 1}" />
      <div style="flex:1;min-width:0;">
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <input type="text" class="st-input photo-cap-input" placeholder="照片小註解（選填）" value="${(p.caption || "").replace(/"/g, "&quot;")}" style="padding:7px 10px;font-size:13px;flex:1;min-width:160px;" />
          <input type="text" class="st-input photo-date-input" placeholder="日期標籤" value="${(p.dateTag || "").replace(/"/g, "&quot;")}" style="padding:7px 10px;font-size:12px;width:110px;" />
        </div>
        ${
          p.uploading
            ? `<div class="st-progress-bar"><div class="st-progress-fill" style="width:${p.progress}%;"></div></div>`
            : `<div style="font-size:11px;color:var(--st-muted);margin-top:4px;">✅ 拍立得 #${idx + 1}</div>`
        }
      </div>
      <div style="display:flex;flex-direction:column;gap:4px;">
        ${idx > 0 ? `<button type="button" class="st-btn move-up" style="padding:3px 8px;font-size:11px;">↑</button>` : ""}
        <button type="button" class="st-btn remove-photo" style="padding:3px 8px;font-size:11px;">✕</button>
      </div>
    `;

    row.querySelector(".photo-cap-input").addEventListener("input", (e) => {
      p.caption = e.target.value;
      schedulePreviewRefresh();
    });
    row.querySelector(".photo-date-input").addEventListener("input", (e) => {
      p.dateTag = e.target.value;
      schedulePreviewRefresh();
    });
    const upBtn = row.querySelector(".move-up");
    if (upBtn) {
      upBtn.addEventListener("click", () => {
        [state.photos[idx - 1], state.photos[idx]] = [state.photos[idx], state.photos[idx - 1]];
        renderPhotoList();
        refreshLivePreview();
      });
    }
    row.querySelector(".remove-photo").addEventListener("click", () => {
      state.photos.splice(idx, 1);
      renderPhotoList();
      refreshLivePreview();
    });

    listEl.appendChild(row);
  });
}

async function handlePhotoFiles(fileList) {
  const files = Array.from(fileList || []).filter(
    (f) => f.type.startsWith("image/") || /\.(heic|heif)$/i.test(f.name || "")
  );
  for (const rawFile of files) {
    if (state.photos.length >= 12) break;
    const isHeic = /\.(heic|heif)$/i.test(rawFile.name || "") || /heic|heif/i.test(rawFile.type || "");
    const localUrl = isHeic ? "/assets/themes/cat-atelier/seal.jpg" : URL.createObjectURL(rawFile);
    const item = {
      uid: Math.random().toString(36).slice(2),
      localUrl,
      stagingId: null,
      uploading: true,
      progress: 5,
      caption: "",
      dateTag: ""
    };
    state.photos.push(item);
    renderPhotoList();
    refreshLivePreview();

    try {
      const optimized = isHeic ? rawFile : await optimizeImageFile(rawFile);
      const uploaded = await uploadFileWithProgress(optimized, (pct) => {
        item.progress = pct;
        renderPhotoList();
      });
      item.stagingId = uploaded.stagingId;
      if (uploaded.previewUrl && (isHeic || uploaded.convertedFromHeic)) {
        item.localUrl = uploaded.previewUrl;
      }
      item.uploading = false;
      renderPhotoList();
      refreshLivePreview();
    } catch (err) {
      alert(`照片上傳失敗：${err.message}`);
      state.photos = state.photos.filter((x) => x.uid !== item.uid);
      renderPhotoList();
      refreshLivePreview();
    }
  }
}

// 3. Video Upload Handling
async function handleVideoFile(file) {
  if (!file) return;
  const localUrl = URL.createObjectURL(file);
  const progressWrap = document.getElementById("videoProgressWrap");
  const progressFill = document.getElementById("videoProgressFill");
  const statusLabel = document.getElementById("videoStatusLabel");
  const previewBox = document.getElementById("videoPreviewBox");
  const fileNameEl = document.getElementById("videoFileName");

  state.video = {
    localUrl,
    stagingId: null,
    uploading: true,
    progress: 0,
    name: file.name
  };

  progressWrap.style.display = "block";
  progressFill.style.width = "2%";
  statusLabel.textContent = `上傳中：${file.name}…`;
  refreshLivePreview();

  try {
    const res = await uploadFileWithProgress(file, (pct) => {
      progressFill.style.width = `${pct}%`;
      statusLabel.textContent = `上傳中：${file.name} (${pct}%)`;
    });
    state.video.stagingId = res.stagingId;
    state.video.uploading = false;
    progressWrap.style.display = "none";
    statusLabel.textContent = "點擊更換其他影片";
    previewBox.style.display = "block";
    fileNameEl.textContent = `🎬 已上傳：${file.name} (${(file.size / 1024 / 1024).toFixed(1)} MB)`;
  } catch (err) {
    state.video = null;
    progressWrap.style.display = "none";
    statusLabel.textContent = "點擊上傳一段短片";
    alert(`影片上傳失敗：${err.message}`);
    refreshLivePreview();
  }
}

// 4. Vouchers List
function renderVouchers() {
  const container = document.getElementById("voucherList");
  container.innerHTML = "";
  state.vouchers.forEach((v, idx) => {
    const row = document.createElement("div");
    row.style.cssText = "display:flex;gap:8px;align-items:center;flex-wrap:wrap;background:var(--st-input-bg);padding:8px 10px;border-radius:12px;border:1px solid var(--st-border);";
    row.innerHTML = `
      <input type="text" class="st-input v-icon" value="${(v.icon || "🐾").replace(/"/g, "&quot;")}" style="width:54px;text-align:center;padding:6px;" />
      <input type="text" class="st-input v-title" value="${(v.title || "").replace(/"/g, "&quot;")}" placeholder="兌換券名稱" style="flex:1;min-width:150px;padding:7px 10px;" />
      <input type="text" class="st-input v-note" value="${(v.note || "").replace(/"/g, "&quot;")}" placeholder="備註（選填）" style="flex:1;min-width:140px;padding:7px 10px;" />
      <button type="button" class="st-btn v-del" style="padding:5px 10px;font-size:12px;">✕</button>
    `;
    row.querySelector(".v-icon").addEventListener("input", (e) => {
      v.icon = e.target.value;
      schedulePreviewRefresh();
    });
    row.querySelector(".v-title").addEventListener("input", (e) => {
      v.title = e.target.value;
      schedulePreviewRefresh();
    });
    row.querySelector(".v-note").addEventListener("input", (e) => {
      v.note = e.target.value;
      schedulePreviewRefresh();
    });
    row.querySelector(".v-del").addEventListener("click", () => {
      state.vouchers.splice(idx, 1);
      renderVouchers();
      refreshLivePreview();
    });
    container.appendChild(row);
  });
}

// Convert SVG string to downloadable PNG
function downloadSvgAsPng(svgMarkup, filename = "birthday-card-qrcode.png") {
  const blob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement("canvas");
    canvas.width = 960;
    canvas.height = 960;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#FFFDF9";
    ctx.fillRect(0, 0, 960, 960);
    ctx.drawImage(img, 40, 40, 880, 880);
    URL.revokeObjectURL(url);
    canvas.toBlob((pngBlob) => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(pngBlob);
      a.download = filename;
      a.click();
    }, "image/png");
  };
  img.src = url;
}

// Show Publish Success Modal (Simple & Clean)
function showPublishModal(result) {
  const modal = document.getElementById("publishModal");
  const content = document.getElementById("publishModalContent");
  const expDate = new Date(result.expiresAt);
  const expStr = `${expDate.getFullYear()}/${String(expDate.getMonth() + 1).padStart(2, "0")}/${String(expDate.getDate()).padStart(2, "0")}`;

  content.innerHTML = `
    <div style="text-align:center;">
      <div style="font-size:30px;line-height:1;">🎉🎂</div>
      <h2 style="font-family:'Noto Serif TC',serif;font-size:22px;margin:6px 0 4px;">生日卡片已建立！</h2>
      <p style="font-size:13px;color:var(--st-muted);margin:0 0 12px;">
        複製連結傳給對方，或下載 QR Code 小卡：
      </p>

      <div style="display:flex;gap:8px;align-items:center;background:var(--st-input-bg);padding:8px 10px;border-radius:12px;border:1px solid var(--st-border);">
        <input type="text" readonly value="${result.shareUrl}" id="publishedUrlInput" style="flex:1;border:none;background:transparent;font-size:13px;font-family:ui-monospace,monospace;color:var(--st-ink);outline:none;" />
        <button type="button" id="copyShareUrlBtn" class="st-btn st-btn-primary" style="padding:6px 14px;">複製連結</button>
      </div>

      <div class="st-grid-2" style="margin-top:14px;align-items:stretch;">
        <div style="padding:12px;border-radius:16px;background:#FFFDF9;border:1px solid var(--st-border);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;">
          <div style="width:136px;height:136px;">${result.qrSvg}</div>
          <button type="button" id="downloadQrPngBtn" class="st-btn" style="font-size:12px;padding:5px 12px;width:100%;">
            🏷️ 下載 QR Code (.png)
          </button>
        </div>

        <div style="padding:12px 14px;border-radius:16px;background:var(--st-accent-soft);text-align:left;font-size:12.5px;line-height:1.6;display:flex;flex-direction:column;justify-content:space-between;gap:8px;">
          <div>
            <div id="modalRetentionLine">⏳ <strong>期限：</strong>保留至 ${expStr}</div>
            <div style="margin-top:4px;">🔑 <strong>永久密語：</strong><code style="padding:2px 6px;border-radius:6px;background:#fff;font-weight:700;">${result.foreverCode}</code></div>
          </div>
          <button type="button" id="instantForeverBtn" class="st-btn" style="background:#fff;width:100%;font-size:12px;padding:7px 10px;">
            ♾️ 直接設為永久保存
          </button>
        </div>
      </div>

      <div style="margin-top:14px;display:grid;grid-template-columns:1fr 1fr;gap:10px;">
        <a href="${result.shareUrl}" target="_blank" class="st-btn st-btn-primary" style="padding:11px;">
          🚀 開啟卡片 ↗
        </a>
        <a href="/api/cards/${encodeURIComponent(result.slug)}/capsule" download class="st-btn" style="padding:11px;">
          📦 下載離線收藏檔
        </a>
      </div>

      <button type="button" id="closePublishModalBtn" class="st-btn" style="margin-top:8px;width:100%;border:none;background:transparent;color:var(--st-muted);padding:6px;">
        返回繼續編輯
      </button>
    </div>
  `;

  modal.style.display = "flex";

  content.querySelector("#copyShareUrlBtn").addEventListener("click", async (e) => {
    try {
      await navigator.clipboard.writeText(result.shareUrl);
      e.target.textContent = "✅ 已複製！";
      setTimeout(() => {
        e.target.textContent = "複製連結";
      }, 2000);
    } catch (_) {
      content.querySelector("#publishedUrlInput").select();
    }
  });

  content.querySelector("#downloadQrPngBtn").addEventListener("click", () => {
    downloadSvgAsPng(result.qrSvg, `${result.slug}-qrcode.png`);
  });

  content.querySelector("#instantForeverBtn").addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    btn.textContent = "設定中…";
    const pRes = await fetch(`/api/cards/${encodeURIComponent(result.slug)}/permanent`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ manageToken: result.manageToken })
    });
    if (pRes.ok) {
      content.querySelector("#modalRetentionLine").innerHTML =
        `♾️ <strong>期限：</strong>已設為永久保存`;
      btn.textContent = "✅ 已永久保存";
    } else {
      btn.disabled = false;
      btn.textContent = "重試永久保存";
    }
  });

  content.querySelector("#closePublishModalBtn").addEventListener("click", () => {
    modal.style.display = "none";
  });
}

// Initialize Studio Events
function initStudio() {
  renderPhotoList();
  applyPresetRole("wife", { announce: false });

  // Live form listeners
  document.getElementById("studioForm").addEventListener("input", schedulePreviewRefresh);
  document.getElementById("studioForm").addEventListener("change", schedulePreviewRefresh);
  document.getElementById("skipEnvelopeToggle")?.addEventListener("change", refreshLivePreview);

  // Audio preview button
  const previewMusicBtn = document.getElementById("previewMusicBtn");
  previewMusicBtn.addEventListener("click", () => {
    studioAudio.unlockFromGesture();
    const style = document.getElementById("musicStyle").value;
    if (audioPreviewPlaying || style === "silent") {
      studioAudio.stop();
      audioPreviewPlaying = false;
      previewMusicBtn.textContent = "🎧 試聽音樂";
    } else {
      studioAudio.stop();
      studioAudio.start(style);
      audioPreviewPlaying = true;
      previewMusicBtn.textContent = "⏹️ 停止試聽";
    }
  });

  // Photo Dropzone
  const photoDrop = document.getElementById("photoDropzone");
  const photoInput = document.getElementById("photoFileInput");
  photoDrop.addEventListener("click", () => photoInput.click());
  photoInput.addEventListener("change", (e) => {
    handlePhotoFiles(e.target.files);
    photoInput.value = "";
  });
  photoDrop.addEventListener("dragover", (e) => e.preventDefault());
  photoDrop.addEventListener("drop", (e) => {
    e.preventDefault();
    handlePhotoFiles(e.dataTransfer.files);
  });

  // Video Dropzone
  const videoDrop = document.getElementById("videoDropzone");
  const videoInput = document.getElementById("videoFileInput");
  videoDrop.addEventListener("click", () => videoInput.click());
  videoInput.addEventListener("change", (e) => {
    if (e.target.files[0]) handleVideoFile(e.target.files[0]);
    videoInput.value = "";
  });
  document.getElementById("removeVideoBtn").addEventListener("click", () => {
    state.video = null;
    document.getElementById("videoPreviewBox").style.display = "none";
    document.getElementById("videoStatusLabel").textContent = "點擊上傳一段短片";
    refreshLivePreview();
  });

  // Gift Image Input
  const giftImgInput = document.getElementById("giftImageInput");
  const giftImgStatus = document.getElementById("giftImageStatus");
  giftImgInput.addEventListener("change", async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const localUrl = URL.createObjectURL(f);
    state.giftImage = { localUrl, stagingId: null, uploading: true };
    giftImgStatus.textContent = "圖片上傳中…";
    refreshLivePreview();
    try {
      const opt = await optimizeImageFile(f);
      const up = await uploadFileWithProgress(opt);
      state.giftImage.stagingId = up.stagingId;
      state.giftImage.uploading = false;
      giftImgStatus.textContent = `✅ 已附上：${f.name}`;
    } catch (err) {
      state.giftImage = null;
      giftImgStatus.textContent = "上傳失敗，請重試";
    }
  });

  // Preset & Custom Vouchers
  document.querySelectorAll(".preset-voucher-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (state.vouchers.length >= 6) return;
      state.vouchers.push({
        icon: btn.dataset.icon,
        title: btn.dataset.title,
        note: btn.dataset.note
      });
      renderVouchers();
      refreshLivePreview();
    });
  });

  document.getElementById("addCustomVoucherBtn").addEventListener("click", () => {
    if (state.vouchers.length >= 6) return;
    state.vouchers.push({ icon: "🐾", title: "", note: "" });
    renderVouchers();
  });

  // Mobile Preview Modal
  const mobFab = document.getElementById("mobilePreviewFab");
  const mobModal = document.getElementById("mobilePreviewModal");
  const mobViewport = document.getElementById("mobilePreviewViewport");
  mobFab.addEventListener("click", () => {
    mobModal.style.display = "flex";
    if (mobilePreviewInstance) mobilePreviewInstance.destroy();
    mobilePreviewInstance = mountBirthdayCard(
      mobViewport,
      {
        slug: "",
        payload: collectDraftPayload(),
        expiresAt: Date.now() + 30 * 24 * 60 * 60 * 1000,
        isPermanent: false
      },
      { embedded: true, skipEnvelope: false }
    );
  });
  document.getElementById("closeMobilePreviewBtn").addEventListener("click", () => {
    mobModal.style.display = "none";
    if (mobilePreviewInstance) {
      mobilePreviewInstance.destroy();
      mobilePreviewInstance = null;
    }
  });

  // Publish Submit
  document.getElementById("studioForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    studioAudio.stop();
    audioPreviewPlaying = false;

    const busyMedia =
      state.photos.some((p) => p.uploading) ||
      (state.video && state.video.uploading) ||
      (state.giftImage && state.giftImage.uploading);
    if (busyMedia) {
      alert("照片或影片還在上傳中，請稍候完成再發佈！");
      return;
    }

    const publishBtn = document.getElementById("publishBtn");
    const origText = publishBtn.textContent;
    publishBtn.disabled = true;
    publishBtn.textContent = "✨ 正在產生卡片連結…";

    try {
      const payload = collectDraftPayload();
      const res = await fetch("/api/cards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          preferredSlug: document.getElementById("preferredSlug").value.trim(),
          foreverCode: document.getElementById("foreverCode").value.trim(),
          passcode: document.getElementById("passcode").value.trim(),
          payload
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "建立失敗");
      showPublishModal(data);
    } catch (err) {
      alert(`發佈失敗：${err.message}`);
    } finally {
      publishBtn.disabled = false;
      publishBtn.textContent = origText;
    }
  });
}

initStudio();

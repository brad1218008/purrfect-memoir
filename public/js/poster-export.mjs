// High-DPI 1080x1920 Keepsake Polaroid Poster Generator (Canvas -> PNG / iOS Web Share)

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function wrapCjkText(ctx, text, maxWidth, maxLines = 6) {
  const paragraphs = String(text || "").split(/\n+/).filter(Boolean);
  const lines = [];
  for (const para of paragraphs) {
    let line = "";
    for (const ch of para) {
      const test = line + ch;
      if (ctx.measureText(test).width > maxWidth && line.length > 0) {
        lines.push(line);
        line = ch;
        if (lines.length >= maxLines) {
          lines[lines.length - 1] = lines[lines.length - 1].slice(0, -1) + "…";
          return lines;
        }
      } else {
        line = test;
      }
    }
    if (line) {
      lines.push(line);
      if (lines.length >= maxLines) return lines;
    }
  }
  return lines;
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export async function generateKeepsakePosterBlob({ payload, theme, resolveAssetUrl }) {
  const W = 1080;
  const H = 1920;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");

  // 1. Paper Background
  ctx.fillStyle = theme.colors.bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle inner card frame
  ctx.strokeStyle = theme.colors.border;
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, 44, 44, W - 88, H - 88, 32);
  ctx.stroke();

  ctx.strokeStyle = theme.colors.gold;
  ctx.lineWidth = 1.5;
  drawRoundedRect(ctx, 60, 60, W - 120, H - 120, 24);
  ctx.stroke();

  // 2. Top Celebration Tag
  ctx.fillStyle = theme.colors.accent;
  ctx.font = '600 28px "PingFang TC", "Noto Serif TC", sans-serif';
  ctx.textAlign = "center";
  const dateLabel = payload.celebrationDate || "SPECIAL BIRTHDAY";
  ctx.fillText(`✦  ${dateLabel} · BIRTHDAY MEMOIR  ✦`, W / 2, 132);

  // 3. Polaroid Frame (First uploaded photo if present, otherwise Theme Hero Artwork)
  const primarySrc =
    payload.photos && payload.photos.length > 0
      ? resolveAssetUrl(payload.photos[0].url)
      : resolveAssetUrl(theme.assets.hero);

  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.16)";
  ctx.shadowBlur = 38;
  ctx.shadowOffsetY = 16;
  ctx.fillStyle = theme.isDark ? "#232F4D" : "#FFFFFF";
  drawRoundedRect(ctx, 110, 175, W - 220, 740, 18);
  ctx.fill();
  ctx.restore();

  try {
    const img = await loadImage(primarySrc);
    const frameX = 142;
    const frameY = 207;
    const frameW = W - 284;
    const frameH = 600;

    ctx.save();
    drawRoundedRect(ctx, frameX, frameY, frameW, frameH, 10);
    ctx.clip();

    const scale = Math.max(frameW / img.width, frameH / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    ctx.drawImage(img, frameX + (frameW - dw) / 2, frameY + (frameH - dh) / 2, dw, dh);
    ctx.restore();
  } catch (_) {}

  // Polaroid bottom caption
  ctx.fillStyle = theme.isDark ? "#E6C382" : "#6E5D53";
  ctx.font = '500 28px "Noto Serif TC", "Songti TC", serif';
  const polaroidCaption =
    (payload.photos && payload.photos[0] && payload.photos[0].caption) ||
    payload.subtitle ||
    "願歲月溫柔，每一天都有幸福相伴";
  ctx.fillText(polaroidCaption.slice(0, 28), W / 2, 868);

  // 4. Headline & Recipient
  ctx.fillStyle = theme.colors.ink;
  ctx.font = '700 58px "Noto Serif TC", "Songti TC", Georgia, serif';
  const titleText = payload.headline || `祝 ${payload.recipientName || "最愛的妳"} 生日快樂`;
  ctx.fillText(titleText.slice(0, 18), W / 2, 1010);

  // Decorative divider
  ctx.strokeStyle = theme.colors.gold;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 140, 1055);
  ctx.lineTo(W / 2 + 140, 1055);
  ctx.stroke();

  // 5. Heartfelt Letter Excerpt
  ctx.fillStyle = theme.colors.ink;
  ctx.font = '400 33px "Noto Serif TC", "PingFang TC", serif';
  ctx.textAlign = "left";
  const lines = wrapCjkText(ctx, payload.letterBody || "", W - 240, 7);
  let textY = 1125;
  for (const l of lines) {
    ctx.fillText(l, 120, textY);
    textY += 56;
  }

  // Signature
  ctx.textAlign = "right";
  ctx.fillStyle = theme.colors.accent;
  ctx.font = '600 32px "Noto Serif TC", "PingFang TC", serif';
  ctx.fillText(`— ${payload.senderName || "永遠愛妳的人"}`, W - 120, Math.max(textY + 28, 1545));

  // 6. Gift Keepsake Ticket Box
  if (payload.mainGift && payload.mainGift.title) {
    const boxY = 1605;
    ctx.fillStyle = theme.colors.accentSoft;
    drawRoundedRect(ctx, 110, boxY, W - 220, 155, 20);
    ctx.fill();
    ctx.strokeStyle = theme.colors.gold;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = theme.colors.accent;
    ctx.font = '600 26px "PingFang TC", sans-serif';
    ctx.fillText("🎁 專屬生日心意禮盒", W / 2, boxY + 54);

    ctx.fillStyle = theme.colors.ink;
    ctx.font = '700 36px "Noto Serif TC", serif';
    ctx.fillText(payload.mainGift.title.slice(0, 22), W / 2, boxY + 112);
  }

  // 7. Footer Stamp
  ctx.textAlign = "center";
  ctx.fillStyle = theme.colors.muted;
  ctx.font = '400 24px "PingFang TC", sans-serif';
  ctx.fillText(`拾光貓語 Purrfect Memoir · 生日時光珍藏紀念卡`, W / 2, 1832);

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), "image/png", 0.95);
  });
}

#!/usr/bin/env bash
set -euo pipefail

DOMAIN="card.britad.com"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TS="$(date +%Y%m%d-%H%M%S)"

if [[ "${EUID}" -ne 0 ]]; then
  echo "請使用 sudo 執行此腳本： sudo bash ${BASH_SOURCE[0]}"
  exit 1
fi

echo "==> [1/4] 安裝 Nginx 設定 /opt/nginx/conf.d/card.conf ..."
cp "${SCRIPT_DIR}/card.conf" /opt/nginx/conf.d/card.conf
docker exec nginx nginx -t
docker exec nginx-b nginx -t
docker exec nginx nginx -s reload
docker exec nginx-b nginx -s reload
echo "    ✅ Nginx A/B 雙線已驗證並平滑載入！"

update_tunnel_yml() {
  local yml_file="$1"
  local backend_url="$2"

  if grep -q "hostname: ${DOMAIN}" "${yml_file}"; then
    echo "    ℹ️ ${yml_file} 已包含 ${DOMAIN}，略過修改"
    return
  fi

  cp "${yml_file}" "${yml_file}.bak-${TS}"
  python3 - "${yml_file}" "${DOMAIN}" "${backend_url}" <<'PY'
import sys

yml_path, domain, backend = sys.argv[1], sys.argv[2], sys.argv[3]
with open(yml_path, "r", encoding="utf-8") as f:
    content = f.read()

target = "  - service: http_status:404"
entry = f"  - hostname: {domain}\n    service: {backend}\n"
if target not in content:
    raise SystemExit(f"找不到結尾規則 {target} 於 {yml_path}")

updated = content.replace(target, entry + target, 1)
with open(yml_path, "w", encoding="utf-8") as f:
    f.write(updated)
PY
  echo "    ✅ 已更新 ${yml_file}（備份於 ${yml_file}.bak-${TS}）"
}

echo "==> [2/4] 更新 Cloudflare Tunnel A/B 設定檔 ..."
update_tunnel_yml "/etc/cloudflared/nginx.yml" "http://127.0.0.1:18127"
update_tunnel_yml "/etc/cloudflared/nginx-b.yml" "http://127.0.0.1:18128"

restart_unit_safely() {
  local unit="$1"
  systemctl restart "${unit}" || true
  sleep 2
  if ! systemctl is-active --quiet "${unit}"; then
    systemctl start "${unit}"
  fi
}

echo "==> [3/4] 輪流重啟 cloudflared-nginx（A 線），確保網站零中斷 ..."
restart_unit_safely "cloudflared-nginx.service"
echo "    等待 10 秒讓 A 線重新連上 Cloudflare Edge ..."
sleep 10

echo "==> [4/4] 輪流重啟 cloudflared-nginx-b（B 線）..."
restart_unit_safely "cloudflared-nginx-b.service"
sleep 3

systemctl is-active --quiet cloudflared-nginx.service && echo "    ✅ cloudflared-nginx (A線): active"
systemctl is-active --quiet cloudflared-nginx-b.service && echo "    ✅ cloudflared-nginx-b (B線): active"

echo ""
echo "🎉 大功告成！請直接打開瀏覽器測試： https://${DOMAIN}"

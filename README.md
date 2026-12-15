# Chibi Raid

Game hành động online nhiều người chơi, đồ họa chibi: cùng nhau săn quái, hạ boss trong 3 phút, quay gacha đồ và đua top.

## Chạy game
1. Mở Terminal tại thư mục này, chạy:
   ```bash
   python3 server/server.py
   ```
   (hoặc double-click `start.command`). Chỉ cần Python 3, không cần cài thêm gì.
2. Máy chủ: mở `http://localhost:8080`.
3. Bạn bè cùng Wi-Fi/LAN: mở địa chỉ `http://<IP-máy-chủ>:8080` mà server in ra.
   Lần đầu macOS có thể hỏi cho phép Python nhận kết nối mạng → chọn **Cho phép**.
4. Chơi qua Internet: mở port 8080 trên router (port-forward) hoặc dùng tunnel (vd. `cloudflared tunnel --url http://localhost:8080`).

Đổi port: `PORT=9000 python3 server/server.py`.

## Điều khiển
| Phím | Tác dụng |
|---|---|
| WASD / mũi tên | Di chuyển |
| Chuột trái / J (giữ) | Đánh thường |
| Space / K / Shift | Lướt (bất tử khi lướt) |
| Chuột phải / L / E | Chiêu đặc biệt |

## Cấu trúc
- `server/config.py` — **mọi thông số cân bằng** (nhân vật, quái, boss, gacha, phần thưởng).
- `server/game.py` — mô phỏng trận đấu (server quyết định mọi thứ).
- `server/store.py` — tài khoản, gacha, bảng xếp hạng (lưu ở `data/*.json`).
- `server/server.py` — HTTP + WebSocket (thư viện chuẩn Python).
- `public/` — client trình duyệt (`js/art.js` vẽ nhân vật/quái, `js/main.js` sảnh + trận).

Xóa thư mục `data/` để reset toàn bộ tài khoản & bảng xếp hạng.
Tài khoản gắn với tên + trình duyệt (token lưu trong trình duyệt), chưa có mật khẩu.

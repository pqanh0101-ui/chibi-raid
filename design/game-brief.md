# Chibi Raid — Game Brief

## Lời bạn nói (giữ nguyên)
- "game play nhiều người chơi được cùng lúc. Có cơ chế gacha đồ từ yếu đến mạnh, có cơ chế tích đồ đua top cao để nhận thưởng cao. có game play đánh nhau, đánh boss"
- Nhanh, căng thẳng, khó · Đồ họa chibi đẹp, đa sắc · Đạt điểm cao nhất trong thời gian giới hạn
- Online LAN/Internet · Hợp tác đánh quái & boss, đua điểm cá nhân · Gacha bằng vàng, đồ lưu giữa các lần chơi, top nhận thưởng
- "Thêm đa dạng nhân vật để lựa chọn"

## Ý tưởng một câu
Nhiều chiến binh chibi vào chung một đấu trường online, có **3 phút** để cùng nhau chém lũ quái và hạ boss. Ai gây nhiều sát thương, nhặt nhiều vàng nhất sẽ đứng top và được thưởng. Vàng dùng để quay gacha lấy vũ khí/giáp mạnh hơn cho trận sau.

## Nhìn thế nào
Canvas 2D, nhân vật chibi đầu to mắt to, tự vẽ bằng code (không emoji). Nền đồng cỏ pastel, quái slime/goblin/dơi nhiều màu, boss khổng lồ có thanh máu. Số sát thương bay lên, hiệu ứng chém, rung màn hình.

## Phút đầu tiên
1. Mở `http://<ip>:8080`, nhập tên, **chọn nhân vật** và màu tóc → vào sảnh: thấy đồ đang mặc, nút **Gacha**, **Bảng xếp hạng**, **Vào trận**.
2. Vào trận: di chuyển WASD/mũi tên, chuột/phím J để đánh, K/Space để lướt (né), L để dùng chiêu đặc biệt (hồi chiêu) — đòn đánh và chiêu khác nhau theo nhân vật.
3. Quái tràn ra từ mép bản đồ ngày càng đông; phút 1:00 và 2:15 boss xuất hiện.

## Thử thách
- Quái mạnh dần theo thời gian và số người chơi; boss có đòn đánh báo trước (vùng đỏ) phải lướt né.
- Chết → hồi sinh sau 5 giây (mất 20% vàng chưa nhặt về). Hết giờ → tổng kết.

## Tính năng (bản đầu)
- Server Python (không cần cài thêm), đồng bộ thời gian thực qua WebSocket, nhiều người chơi một phòng.
- Chiến đấu: đánh thường, lướt, chiêu đặc biệt; 3 loại quái + 1 boss có 2 kiểu đòn.
- **6 nhân vật chibi**, mỗi người ngoại hình, chỉ số, đòn đánh và chiêu riêng (đổi được ở sảnh trước mỗi trận):

| Nhân vật | Vai trò | Đòn thường | Chiêu đặc biệt (L) |
|---|---|---|---|
| **Kiếm Sĩ** (Mika) | Cân bằng, cận chiến | Chém vòng cung trước mặt | Lốc Kiếm: xoay tròn gây sát thương xung quanh 2s |
| **Hiệp Sĩ** (Bun) | Đỡ đòn, máu trâu, chậm | Đập khiên ngắn, đẩy lùi | Thành Trì: giảm 70% sát thương nhận 3s, khiêu khích quái & boss |
| **Cung Thủ** (Lyn) | Tầm xa, nhanh | Bắn tên thẳng | Mưa Tên: rải tên xuống một vùng |
| **Pháp Sư** (Momo) | Sát thương phép lớn, máu giấy | Cầu lửa nổ lan | Thiên Thạch: báo trước rồi nổ cực mạnh |
| **Sát Thủ** (Kuro) | Cực nhanh, chí mạng cao | Đâm dao liên hoàn | Ảnh Bộ: dịch chuyển xuyên quái, chém mọi kẻ trên đường |
| **Mục Sư** (Hana) | Hỗ trợ, hồi máu đồng đội | Bắn hạt sáng | Ánh Thánh: hồi máu mọi đồng đội gần + choáng quái |

- Đồ gacha dùng chung cho mọi nhân vật (vũ khí tự đổi hình dáng theo nhân vật đang chọn).
- Điểm = sát thương + hạ quái + hạ boss; vàng rơi từ quái.
- Gacha: 5 độ hiếm (Thường → Hiếm → Sử thi → Huyền thoại → Thần thoại), ô vũ khí & giáp, tăng sát thương/máu/tốc độ. Quay 1 hoặc 10 lần, có bảo hiểm (pity).
- Kho đồ & vàng lưu trên server theo tên người chơi.
- Bảng xếp hạng: top điểm mọi thời đại + top trận; top 1/2/3 mỗi trận nhận thưởng vàng & vé gacha.

## Để sau
Tài khoản/mật khẩu, nhiều phòng, mở khóa nhân vật/skin qua gacha, cây kỹ năng, âm thanh, chống gian lận nghiêm ngặt, triển khai lên Internet công khai (bản đầu: LAN, hoặc mở Internet qua port-forward/tunnel).

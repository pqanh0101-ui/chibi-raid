#!/bin/bash
# Double-click (macOS) sau khi sửa game: lưu thay đổi và đẩy lên GitHub.
# Render sẽ tự build lại và cập nhật bản web sau khoảng 1-2 phút.
cd "$(dirname "$0")"
git add -A
if git diff --cached --quiet; then
  echo "Không có thay đổi nào để đăng."
else
  read -r -p "Mô tả ngắn thay đổi (Enter để bỏ qua): " msg
  git commit -m "${msg:-Cập nhật game $(date '+%d/%m/%Y %H:%M')}"
fi
git push && echo "✅ Đã đẩy lên GitHub. Render đang cập nhật bản web (1-2 phút)."
read -r -p "Nhấn Enter để đóng..."

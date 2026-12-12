---
name: example-skill
description: Mô tả ngắn việc skill thực hiện và nêu rõ khi nào Claude nên kích hoạt skill này.
---

# Example Skill

## Mục tiêu
Nêu rõ kết quả mà skill phải tạo ra. Chỉ tập trung vào một nhóm công việc.

## Khi nào sử dụng
- Dùng khi người dùng yêu cầu ...
- Dùng khi nhiệm vụ cần ...
- Không dùng khi ...

## Thông tin cần kiểm tra
1. Đọc `CLAUDE.md` và các rule liên quan.
2. Kiểm tra cấu trúc thư mục và file hiện có trước khi sửa.
3. Tìm cách triển khai đang được dự án sử dụng.
4. Xác định các ràng buộc tương thích trước khi thay đổi.

## Quy trình thực hiện
1. Phân tích yêu cầu và phạm vi ảnh hưởng.
2. Lập kế hoạch ngắn nếu thay đổi nhiều file hoặc nhiều thành phần.
3. Thực hiện theo từng bước nhỏ.
4. Tuân thủ `.claude/rules/code-style.md`.
5. Kiểm tra lỗi, tham chiếu và các chức năng liên quan.
6. Báo cáo file đã thay đổi và kết quả kiểm tra.

## Quy tắc bắt buộc
- Không tự ý thêm comment, docstring hoặc TODO comment.
- Dùng TAB để thụt lề trong HTML/CSS/JS/TS, trừ khi formatter hoặc quy ước bắt buộc của file yêu cầu khác.
- Dùng PascalCase cho tên hàm và biến mới khi không xung đột với framework, API, database hoặc quy ước hiện hữu.
- Tên hàm và biến phải mô tả rõ chức năng.
- Không tạo thư mục trùng mục đích; ưu tiên cấu trúc hiện có.
- Asset lấy từ fork phải nhập vào thư mục asset dùng chung hiện có; kiểm tra trùng tên và cập nhật đường dẫn, không ghi đè âm thầm.
- Không sửa ngoài phạm vi yêu cầu nếu chưa giải thích lý do.

## Kiểm tra hoàn tất
- [ ] Đã đọc hướng dẫn và rule liên quan.
- [ ] Đã kiểm tra cấu trúc hiện có trước khi tạo file.
- [ ] Không có comment mới ngoài yêu cầu.
- [ ] Định dạng và quy tắc đặt tên đã được tuân thủ.
- [ ] Không tạo thư mục/file trùng lặp.
- [ ] Đã kiểm tra các tham chiếu và chức năng bị ảnh hưởng.
- [ ] Đã báo cáo rõ kết quả và phần chưa thể xác minh.

## Báo cáo
- Đã làm:
- File đã tạo/sửa:
- Kiểm tra đã chạy:
- Kết quả:
- Việc còn lại:

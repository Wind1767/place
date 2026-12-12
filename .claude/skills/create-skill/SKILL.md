---
name: create-skill
description: Tạo mới hoặc cập nhật Claude Code skill cho dự án. Dùng khi người dùng yêu cầu tạo skill, bổ sung quy trình tự động hóa, hoặc chuẩn hóa một tác vụ lặp lại thành skill.
---

# Create Skill

## Mục tiêu
Tạo skill ngắn gọn, có thể tái sử dụng và chỉ dẫn Claude thực hiện một loại nhiệm vụ nhất quán với quy tắc của repository.

## Quy trình
1. Đọc `CLAUDE.md` và `.claude/rules/` để nắm quy tắc dự án.
2. Xác định một mục tiêu chính, các tình huống kích hoạt và trường hợp không nên dùng skill.
3. Kiểm tra `.claude/skills/` để tránh tạo skill trùng lặp.
4. Tạo thư mục tên `kebab-case` trong `.claude/skills/<skill-name>/`.
5. Tạo `SKILL.md` dựa trên `.claude/skills/create-skill/assets/skill-template.md`.
6. Viết phần `description` cụ thể: nêu công việc và tín hiệu kích hoạt, không viết chung chung.
7. Chia hướng dẫn thành mục tiêu, khi nào dùng, thông tin cần kiểm tra, quy trình, quy tắc, kiểm tra hoàn tất và báo cáo.
8. Chỉ thêm `references/`, `scripts/` hoặc `assets/` khi thật sự cần; không nhồi toàn bộ tài liệu dự án vào SKILL.md.
9. Giữ `SKILL.md` tập trung vào hướng dẫn thao tác. Đưa tài liệu dài hoặc thông tin chuyên sâu sang file tham chiếu và chỉ rõ khi nào cần đọc.
10. Kiểm tra đường dẫn, tên skill, YAML frontmatter và các liên kết file trước khi hoàn tất.

## Tiêu chuẩn
- Một skill chỉ nên xử lý một nhóm nhiệm vụ có liên quan.
- Tên thư mục skill dùng chữ thường và dấu gạch ngang.
- `name` trong frontmatter phải khớp tên thư mục.
- `description` phải nói rõ skill làm gì và khi nào nên được kích hoạt.
- Không tạo skill chỉ để chứa thông tin tĩnh; thông tin luôn cần biết nên đặt trong `CLAUDE.md` hoặc rules.
- Không sao chép nguyên văn các quy tắc toàn cục nếu chỉ cần tham chiếu đến `CLAUDE.md` hoặc `.claude/rules/code-style.md`.
- Tuân thủ toàn bộ quy tắc code style của dự án.
- Không tự ý thêm comment vào code mẫu hoặc script.
- Không tạo thư mục asset riêng cho nội dung fork; nhập asset vào thư mục dùng chung hiện có theo quy tắc dự án.

## Kiểm tra hoàn tất
- [ ] Không trùng skill hiện có.
- [ ] Tên thư mục và frontmatter hợp lệ, đồng nhất.
- [ ] Description có tín hiệu kích hoạt rõ ràng.
- [ ] Quy trình có thể làm theo từng bước.
- [ ] Có tiêu chí kiểm tra kết quả.
- [ ] Tài liệu tham chiếu được đặt riêng khi cần.
- [ ] Tuân thủ `CLAUDE.md` và `.claude/rules/`.

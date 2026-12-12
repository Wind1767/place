# Hướng dẫn tạo Skill cho Claude Code

## Skill dùng để làm gì?
Skill đóng gói quy trình có thể tái sử dụng cho một loại nhiệm vụ, ví dụ sửa bug, review code, cập nhật tài liệu hoặc kiểm tra release.

## Cấu trúc khuyến nghị

```text
.claude/
└── skills/
    └── ten-skill/
        ├── SKILL.md
        ├── references/
        │   └── huong-dan-chi-tiet.md
        ├── scripts/
        └── assets/
```

Chỉ tạo thư mục con khi skill thực sự cần tài liệu tham chiếu, script hoặc asset. Skill đơn giản chỉ cần `SKILL.md`.

## Frontmatter mẫu

```yaml
---
name: fix-bug
description: Phân tích và sửa lỗi trong dự án. Dùng khi người dùng báo lỗi, cung cấp log lỗi hoặc yêu cầu khắc phục hành vi sai.
---
```

## Cách viết description
Description cần trả lời hai câu hỏi:
- Skill làm nhiệm vụ gì?
- Claude nên kích hoạt skill trong tình huống nào?

Tránh description quá chung như “Hỗ trợ lập trình” hoặc “Làm việc với dự án”.

## Nguyên tắc chia nội dung
- `CLAUDE.md`: thông tin nền và quy tắc luôn cần tuân thủ.
- `.claude/rules/`: quy tắc theo chủ đề hoặc phạm vi file.
- `.claude/skills/`: quy trình thực hiện một tác vụ.
- `references/`: tài liệu dài mà skill chỉ cần đọc khi có liên quan.
- `scripts/`: công cụ hỗ trợ có thể chạy, nếu thật sự cần.

## Tạo skill mới
1. Kiểm tra skill hiện có để tránh trùng lặp.
2. Sao chép `.claude/skills/create-skill/assets/skill-template.md`.
3. Đổi tên thư mục và trường `name` thành dạng `kebab-case`.
4. Viết description có điều kiện kích hoạt cụ thể.
5. Điền quy trình theo từng bước và tiêu chí hoàn tất.
6. Kiểm tra lại các đường dẫn và quy tắc code style.

## Ví dụ
- `fix-bug`: phân tích log, tìm nguyên nhân, sửa và kiểm tra hồi quy.
- `add-feature`: phân tích yêu cầu, lập kế hoạch, triển khai và kiểm thử tính năng.
- `review-code`: rà soát lỗi logic, bảo mật, hiệu năng và khả năng bảo trì.
- `release-check`: kiểm tra build, cấu hình, migration và checklist trước phát hành.

## Lưu ý
Không biến mọi yêu cầu thành skill. Chỉ tạo skill cho quy trình lặp lại hoặc có nhiều bước cần Claude tuân thủ ổn định.

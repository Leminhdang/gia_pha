# Cơ sở dữ liệu

| Nhóm | Bảng |
| --- | --- |
| Danh tính và phân quyền | `profiles`, `family_trees`, `family_tree_users`, `invitations` |
| Phả hệ | `family_branches`, `members`, `member_private_details`, `family_unions`, `union_participants`, `parent_child_relationships` |
| Ngày và tư liệu | `member_events`, `family_events`, `family_articles`, `media`, `member_media`, `sources`, `member_sources` |
| Hoạt động | `audit_logs`, `notifications`, `tree_layouts`, `ancestry_locks`, `tree_changes` |

Mỗi gia phả có một UUID. Khóa ngoại ghép cùng mã cây giữ thành viên, chi họ, gia đình và tư liệu trong cùng gia phả. Quan hệ cha mẹ – con chỉ rõ loại quan hệ và có thể tham chiếu một liên kết gia đình. Khóa duy nhất chặn trùng. Trigger cập nhật dòng khóa theo gia phả trước khi truy vấn hậu duệ để chặn vòng lặp đồng thời. Quan hệ giữ nguyên khi hồ sơ bị xóa mềm.

Chuẩn hóa tên bằng PostgreSQL `unaccent`, xử lý chữ đ và lập chỉ mục theo gia phả. Ngày có độ chính xác riêng. Khi lưu tháng và năm, ngày đầu tháng chỉ dùng làm đại diện nội bộ và giao diện hiển thị tháng/năm. Ngày âm của ngày giỗ lưu theo ngày, tháng, năm tùy chọn và cờ nhuận. Khi thiếu ngày, hồ sơ có thể lưu năm hoặc để trống.

Migration kiểm soát phiên bản ở `supabase/migrations`. Sinh lại kiểu TypeScript từ siêu dữ liệu Postgres của migration bằng `npm run db:types`. Có thể đối chiếu với máy chủ Supabase cục bộ bằng `npx supabase gen types typescript --local --schema public`.

`tree_changes` tích lũy tín hiệu để Realtime đọc. Với dự án lớn, quản trị viên có thể định kỳ dọn dữ liệu cũ và bật autovacuum phù hợp. Nhật ký `audit_logs` cần chính sách lưu giữ riêng phù hợp dữ liệu dòng họ.

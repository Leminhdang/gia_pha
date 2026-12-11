# Bảo mật và phân quyền

Gia phả luôn riêng tư. PostgreSQL lấy quyền từ thành viên đang hoạt động của đúng cây. Mọi bảng nghiệp vụ được bật RLS. Các chính sách cho phép đúng thao tác theo vai trò và tập dữ liệu.

| Vai trò | Quyền |
| --- | --- |
| Chủ gia phả | Quản lý gia phả, phân quyền, chuyển quyền sở hữu |
| Quản trị viên | Quản lý nội dung, liên hệ riêng, mời và quản lý viewer/editor |
| Biên tập viên | Tạo và sửa nội dung, xem nhật ký và khôi phục hồ sơ theo phạm vi |
| Người xem | Xem hồ sơ đang hoạt động được chia sẻ với người có quyền trên cây |

Liên hệ riêng nằm trong bảng riêng, chỉ chủ gia phả và quản trị viên đọc được. Máy chủ dùng khóa publishable và cookie phiên mà Supabase xác thực. Đăng ký không bắt buộc xác nhận email, nên email của tài khoản không chứng minh quyền sở hữu hộp thư. Lời mời theo email chỉ được nhận khi có token, token ngẫu nhiên có hạn 7 ngày và chỉ lưu dạng băm. Liên kết chia sẻ dùng chung chỉ cấp quyền người xem hoặc biên tập viên, có thể đặt hạn hoặc thu hồi, và cũng chỉ lưu dạng băm. Ai có liên kết còn hiệu lực đều tham gia được, nên chỉ gửi liên kết vào nhóm gia đình tin cậy. Thu hồi liên kết không gỡ quyền của người đã tham gia. Tài khoản đang bị tạm ngưng không dùng liên kết để vào lại được. Giao dịch chuyển quyền khóa hàng cây và chuyển đúng một chủ. Ghi thay đổi hồ sơ so khớp `updated_at` để tránh đè dữ liệu người khác vừa sửa.

Bucket `genealogy` riêng tư. Các đường dẫn bắt đầu bằng UUID gia phả và dùng mã ngẫu nhiên. Giao diện nhận URL ký có hiệu lực 5 phút. Người đã có URL ký có thể dùng URL trong thời hạn còn lại sau khi quyền thay đổi. Giao diện giới hạn tệp 4 MB để phù hợp mức yêu cầu của Vercel. Bucket áp dụng trần 10 MB. Máy chủ kiểm tra MIME cùng dấu nhận dạng tệp. Phả ký định dạng bằng cú pháp giới hạn và xuất React text nodes để thoát HTML.

Các RPC đặc quyền có `search_path` rỗng, tham chiếu lược đồ tường minh, kiểm tra quyền và cấp `EXECUTE` theo vai trò phù hợp. Nhật ký do trigger ghi, tài khoản ứng dụng chỉ có quyền đọc theo RLS. Sự kiện Realtime thông báo thay đổi theo cây qua bảng chỉ đọc và không chuyển hàng hồ sơ thô.

Bộ kiểm thử PGlite kiểm tra RLS, chu trình, trùng lặp, tệp, liên hệ cá nhân, lời mời, chuyển quyền và rollback. Bài kiểm thử Playwright với Supabase cục bộ kiểm tra API, xác thực và dữ liệu sau tải lại. Xem trạng thái từng lần chạy trong [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md).

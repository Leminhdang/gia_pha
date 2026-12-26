# Kiến trúc

Next.js App Router hiển thị giao diện tiếng Việt và xác thực phiên bằng Supabase SSR. Server Components truy vấn dữ liệu theo gia phả đang chọn. Các thao tác ghi chạy qua Server Actions với Zod và sử dụng phiên của tài khoản hiện tại. Cookie chỉ lưu phiên, lựa chọn gia phả và chế độ mẫu. Trình duyệt lưu lựa chọn sáng tối.

- `src/app` có trang xác thực, chấp nhận lời mời và nhóm trang gia phả được bảo vệ.
- `src/server` điều phối nghiệp vụ, truy vấn Supabase theo gia phả và kiểm tra quyền ở mỗi điểm ghi.
- `src/lib/genealogy` có chuẩn hóa tên, tính thế hệ, tra cứu quan hệ, bố trí và xuất cây, cùng bộ đọc dữ liệu nhập.
- `src/lib/lunar.ts` dùng thư viện lịch âm Nhất Nguyệt (MIT), quy đổi theo UTC+7 và tính ngày dân sự ở `Asia/Ho_Chi_Minh`. Dữ liệu ngày âm, tháng âm và cờ nhuận lưu riêng. [Thư viện lịch âm Nhất Nguyệt](https://www.npmjs.com/package/@nhatnguyet/am-lich)
- `src/components` gồm shell responsive, thẻ người dùng, biểu đồ Recharts, canvas React Flow và các biểu mẫu.
- `supabase/migrations` lưu toàn bộ thay đổi lược đồ, chính sách RLS, các giao dịch và bucket riêng tư.

React Flow dùng bố cục phân tầng theo quan hệ cha mẹ – con. Điểm nối gia đình liên kết các phối ngẫu và gom cạnh con theo gia đình khi đã khai báo. Kéo canvas thay đổi góc nhìn. Tính đời dùng gốc đã chọn và chỉ tính các quan hệ tổ tiên được hỗ trợ. Người phối ngẫu ngoài đường gia phả được giữ trạng thái chưa xác định đời trừ khi có ghi đè.

Các trigger ghi tín hiệu vào `tree_changes`. Bản tin Realtime mang mã gia phả và thời gian, được đọc theo RLS. Trình duyệt gộp các tín hiệu đến gần nhau trước khi làm mới Server Components. PostgreSQL giữ dữ liệu chính thức.

Mỗi trang gọi `dataset(...)` với đúng các bảng cần dùng. Kiểu `DataFor` báo lỗi biên dịch khi giao diện đọc phần chưa tải. Cột truy vấn khai báo ở `src/server/columns.ts`. Lịch sử chỉnh sửa đọc riêng qua `auditTrail` vì bảng này tăng nhanh. Mọi trang riêng tư dùng chung một route nên các thành phần nặng phải nhập từ `src/components/lazy.tsx` để tách mã.

## Tham khảo

Đã khảo sát trình duyệt cây và tìm tên theo dấu, cách tổ chức lịch giỗ, cộng tác, hồ sơ, phả ký và tra cứu họ hàng. Ảnh nhà thờ họ của ứng dụng được tạo riêng cho dự án. [Việt Phả Đồ](https://vietphado.com/) · [Gramps Web](https://www.grampsweb.org/) · [Phả Tuệ](https://phatue.vn/) · [Gia Phả Online](https://giapha.huka.dev/) · [Gia Phả OS](https://github.com/homielab/giapha-os)

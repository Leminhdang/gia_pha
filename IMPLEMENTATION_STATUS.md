# Trạng thái triển khai

## Đã có trong mã nguồn

- Giao diện tổng quan và các trang nghiệp vụ tiếng Việt, chế độ sáng/tối, điều hướng responsive.
- Supabase SSR Auth, lời mời dùng một lần, phân quyền, gia phả riêng tư, hồ sơ và chi họ.
- React Flow với chế độ dọc/ngang, bộ lọc, tìm tên có/không dấu, thu gọn nhánh, chi tiết và thao tác nhanh. Xuất SVG, PNG, PDF và in.
- Bộ tính đời có thủy tổ, quan hệ qua tổ tiên chung, quy đổi lịch âm Việt Nam và cấu hình lặp ngày giỗ.
- Phả ký có định dạng cơ bản, ảnh và PDF bằng Storage riêng tư, gắn tệp với thành viên, thùng rác và nhật ký chỉnh sửa.
- JSON/CSV/GEDCOM cơ bản với xem trước, nhận diện tên trùng, tùy chọn ghép và nhập trong một giao dịch.
- Hai chế độ dữ liệu dev gồm bản xem ngay và seed tùy chọn cho Supabase cục bộ.

## Còn hạn chế

- Chủ gia phả có thể tải bản lưu JSON đầy đủ của cây. Màn hình nhập JSON phục hồi hồ sơ và quan hệ từ định dạng phả hệ. Khôi phục toàn bộ môi trường dùng bản sao PostgreSQL và Storage.
- Tra cứu xưng hô hỗ trợ quan hệ trực hệ, ông bà nội/ngoại, anh chị em và anh chị em họ khi đủ dữ kiện. Cách gọi bác/chú/cô/cậu/dì được giới hạn theo dòng và tuổi đã ghi nhận. Vai vế phức tạp hoặc theo vùng có thể cần diễn giải thêm.
- Quy trình sao lưu vận hành cần diễn tập trên hạ tầng của đơn vị triển khai. Hạn chế GEDCOM được ghi ở [docs/BACKUP.md](docs/BACKUP.md).
- Đo hiệu năng và phân trang phía cơ sở dữ liệu cần thực hiện với gia phả quy mô lớn.

## Kiểm tra

| Hạng mục | Kết quả |
| --- | --- |
| ESLint và TypeScript strict | Đạt |
| Vitest | 18 bài đạt, gồm RLS PostgreSQL nhúng, seed, phả hệ, lịch âm, nhập xuất và một bài tích hợp Supabase cục bộ |
| Playwright | 4 bài đạt trên bản dựng production với Chrome native. Đã kiểm tra tìm tên, hồ sơ, đổi hướng cây, xuất SVG, lịch trên di động, đăng ký/đăng nhập, ảnh đại diện, chọn thủy tổ, chỉnh sửa từ cây, thêm vợ/chồng và con, cùng lưu dữ liệu sau tải lại |
| Supabase Auth, PostgreSQL, Storage | Sáu migration áp dụng cục bộ. Kiểm tra từ chối truy cập khác cây, giới hạn quyền viewer, lời mời, URL ký ảnh và quyền xuất bản lưu trữ |
| Bản dựng production | Đạt bằng `npm run build` với Webpack |
| Diễn tập sao lưu PostgreSQL | Đã dump cơ sở dữ liệu cục bộ và khôi phục vào cơ sở dữ liệu tạm. Đối chiếu 2 hồ sơ và 1 quan hệ từ bộ kiểm thử. Đợt chạy đầu cho thấy role postgres mặc định không thể khôi phục một hàm nội bộ Realtime vào cơ sở dữ liệu trống. Đợt chạy với role nền tảng cục bộ đã đạt |
| Diễn tập chuyển toàn bộ tệp Storage sang dự án khác | Đã kiểm tra lưu và đọc ảnh qua API. Quy trình chuyển toàn bucket được hướng dẫn và còn cần diễn tập trên đích thực tế |

Các bài ghi dữ liệu, migration và diễn tập khôi phục đều sử dụng Supabase cục bộ. Cấu hình Supabase từ xa trong workspace được giữ nguyên.

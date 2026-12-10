# Triển khai lên Vercel và Supabase

## Cơ sở dữ liệu

Tạo dự án Supabase dành riêng cho Cội Nguồn. Xác nhận mã dự án và quyền thay đổi trước khi áp dụng migration. Trên dự án đã có dữ liệu, sao lưu và chạy thử migration trên môi trường staging.

```bash
npx supabase login
npx supabase link --project-ref "$COI_NGUON_PROJECT_REF"
npx supabase db push --dry-run
npx supabase db push
```

Bật xác nhận email trong Supabase Auth. Đặt Site URL là tên miền HTTPS chính thức. Thêm URL `https://ten-mien-cua-ban/auth/callback` và `https://ten-mien-cua-ban/auth/callback?mode=reset` vào danh sách chuyển hướng được phép. Dùng SMTP của đơn vị vận hành nếu cần xác minh email cho người dùng ngoài nhóm phát triển.

Mặc định ứng dụng hỗ trợ callback PKCE trên cùng trình duyệt. Để người dùng mở email trên thiết bị khác, có thể cấu hình mẫu email xác nhận dùng `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email` và mẫu khôi phục dùng `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery`.

## Ứng dụng

```bash
npm ci
npm run build
npx vercel
npx vercel env add NEXT_PUBLIC_SUPABASE_URL production
npx vercel env add NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY production
npx vercel env add NEXT_PUBLIC_APP_URL production
npx vercel --prod
```

Dùng Node.js 22 trên Vercel. Đặt `NEXT_PUBLIC_APP_URL` đúng origin HTTPS của dự án. Cấu hình môi trường Preview riêng và trỏ Preview vào Supabase staging nếu cần. Khóa publishable cho trình duyệt được bảo vệ bằng RLS. Giữ khóa quản trị và chuỗi kết nối PostgreSQL ở hệ thống vận hành.

Sau khi triển khai, xác nhận email, tạo một gia phả thử nghiệm, thêm thủy tổ, thử vai trò viewer từ tài khoản thứ hai, thử mở ảnh đã ký và chạy diễn tập sao lưu với dữ liệu thử nghiệm. [Hướng dẫn Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started)

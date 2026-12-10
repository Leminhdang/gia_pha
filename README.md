# Cội Nguồn – Gia Phả Điện Tử

Ứng dụng tiếng Việt để lưu hồ sơ các thế hệ, trực quan hóa quan hệ dòng họ, theo dõi ngày giỗ và bảo quản tư liệu gia đình. Ứng dụng sử dụng Next.js App Router và Supabase Auth, PostgreSQL, Storage và Realtime.

## Chạy trên máy phát triển

Cần Node.js 22 và npm. Để chạy Supabase trên máy, cài Docker Desktop và Supabase CLI.

```bash
nvm use
npm ci
cp -n .env.example .env.local
npm run dev
```

Mở `http://localhost:3000`. Khi thiếu URL hoặc khóa Supabase, ứng dụng mở gia phả mẫu chỉ đọc với 42 thành viên hư cấu. Khi đã cấu hình Supabase, chọn **Xem gia phả mẫu** ở trang đăng nhập để xem cùng bộ dữ liệu.

### Supabase cục bộ và chủ gia phả đầu tiên

```bash
npx supabase start
npx supabase migration up --local
npx supabase status
```

Trong `.env.local`, đặt `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` theo mục **Publishable** của lệnh `status`, và `NEXT_PUBLIC_APP_URL=http://localhost:3000`. Nếu stack chỉ cung cấp khóa anon, dùng biến `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Khởi động lại Next.js.

Mở `http://localhost:3000/register`, đăng ký, xác nhận email nếu dự án yêu cầu, rồi đăng nhập. Chọn **Tạo gia phả**, thêm hồ sơ thủy tổ và chọn hồ sơ đó ở **Cài đặt gia phả** để tính đời. Tài khoản tạo cây trở thành chủ gia phả và có thể mời người thân từ **Người dùng và phân quyền**.

### Nạp dữ liệu hư cấu vào Supabase cục bộ

Đăng ký tài khoản cục bộ `demo@coinguon.local`, rồi chạy lệnh sau với PostgreSQL client. Seed được phát hành riêng để có thể xây dựng gia phả trống theo mặc định.

```bash
psql -v ON_ERROR_STOP=1 'postgresql://postgres:postgres@127.0.0.1:54322/postgres' -f supabase/seed.sql
```

Có thể dùng Docker nếu máy chưa cài `psql`.

```bash
docker exec -i supabase_db_coi-nguon-local psql -U postgres -d postgres -v ON_ERROR_STOP=1 < supabase/seed.sql
```

Tài khoản demo phải thuộc stack cục bộ. Tập lệnh tái sử dụng cây đã seed nếu chạy nhiều lần.

## Kiểm tra và tạo kiểu dữ liệu

```bash
npm run lint
npm run typecheck
npm test
npm run db:types
npx playwright install chromium
npm run test:e2e
npm run build
npm start
```

Các bài kiểm thử SQL chạy trên PostgreSQL nhúng PGlite với lớp mô phỏng lược đồ nền tảng Supabase. Để chạy thêm bài kiểm thử tạo tài khoản, lưu gia phả và đọc lại sau khi tải trang, đặt `TEST_SUPABASE_URL` và `TEST_SUPABASE_KEY` trỏ vào stack cục bộ đang chạy với xác nhận email tắt.

```bash
export TEST_SUPABASE_URL=http://127.0.0.1:54321
export TEST_SUPABASE_KEY='<khóa publishable cục bộ>'
npm test
npm run test:e2e
```

Nếu đã cài Chrome, có thể đặt `PLAYWRIGHT_CHROME` bằng đường dẫn tới tệp thực thi Chrome.

## Triển khai và sao lưu

Xem [hướng dẫn Vercel và Supabase](docs/DEPLOYMENT.md) để áp dụng migration vào dự án được cấp phép và cấu hình email.

```bash
npx vercel
npx vercel --prod
```

Trong ứng dụng, **Sao lưu và khôi phục** hỗ trợ xuất JSON phả hệ, CSV và GEDCOM. [Quy trình sao lưu vận hành](docs/BACKUP.md) có lệnh sao lưu và khôi phục PostgreSQL, đồng bộ tệp Storage và phạm vi từng định dạng.

- [Kiến trúc](ARCHITECTURE.md)
- [Cơ sở dữ liệu](DATABASE.md)
- [Bảo mật](SECURITY.md)
- [Trạng thái triển khai và kiểm thử](IMPLEMENTATION_STATUS.md)

# Sao lưu và khôi phục

## Dữ liệu phả hệ tải từ ứng dụng

- **JSON v1** chứa hồ sơ đang hiển thị, quan hệ cha mẹ – con và liên kết gia đình. Người nhập cần xem trước, đối chiếu hồ sơ trùng, chọn hồ sơ có sẵn nếu muốn và xác nhận. Cơ sở dữ liệu nhập tất cả trong một giao dịch.
- **Bản lưu trữ đầy đủ JSON v1** dành cho chủ gia phả, bao gồm hồ sơ đã xóa, chi họ, liên hệ riêng, quan hệ, lịch, tư liệu, nguồn và nhật ký. Tệp ảnh/PDF và tài khoản Supabase cần sao lưu theo quy trình vận hành. Giao diện nhập hỗ trợ bản JSON phả hệ.
- **CSV** hỗ trợ các cột `full_name,saint_name,gender,living_status,birth_year,death_year,hometown`. Cột tên là bắt buộc. Dùng mã `male,female,unknown` và `living,deceased,unknown`. Giá trị có thể bị thêm dấu nháy đầu khi xuất nếu phần mềm bảng tính có thể hiểu thành công thức.
- **GEDCOM 5.5.1, UTF-8** hỗ trợ người, giới tính, thông tin ngày sinh/mất cơ bản, gia đình, ly hôn và cạnh con ruột. GEDCOM đang giới hạn ở bản ghi cơ bản; nguồn dẫn, âm lịch, quyền riêng tư, tác phẩm, vật đính kèm, trường tùy chỉnh, nhận nuôi, người giám hộ và khoảng ngày không được trao đổi đầy đủ. Dùng JSON v1 để giữ loại cạnh.
- **SVG/PNG/PDF** là bản trực quan. SVG thích hợp để in cây lớn. PNG/PDF dùng ảnh được giới hạn kích thước để tránh vượt bộ nhớ trình duyệt.

Cả ba định dạng dữ liệu chỉ xuất được bản ghi mà tài khoản đang có quyền đọc. Để lưu toàn bộ hệ thống gồm chi họ, sự kiện, hội viên, nguồn, nhật ký, thông tin liên hệ và tệp cần thực hiện sao lưu vận hành.

## Sao lưu vận hành

Chuẩn bị Supabase CLI, Docker và PostgreSQL client. Đặt biến `COI_NGUON_OLD_DB_URL` và `COI_NGUON_NEW_DB_URL` bằng trình quản lý bí mật. Dùng kết nối trực tiếp hoặc Session Pooler. Đặt quyền thư mục sao lưu ở chế độ riêng tư. Chọn thời điểm ít ghi dữ liệu và giữ bản sao PostgreSQL cùng đợt với bản sao tệp.

```bash
mkdir -p backup-coi-nguon
chmod 700 backup-coi-nguon
npx supabase db dump --remote="$COI_NGUON_OLD_DB_URL" -f backup-coi-nguon/roles.sql --role-only
npx supabase db dump --remote="$COI_NGUON_OLD_DB_URL" -f backup-coi-nguon/schema.sql
npx supabase db dump --remote="$COI_NGUON_OLD_DB_URL" -f backup-coi-nguon/data.sql --use-copy --data-only -x 'storage.buckets_vectors' -x 'storage.vector_indexes'
```

Tạo profile AWS CLI với thông tin S3 ở Storage > Configuration, đặt vùng theo Supabase, và tải riêng bytes của bucket. Bảo quản tệp và metadata ở nơi mã hóa, giới hạn truy cập và lưu manifest kiểm tra toàn vẹn.

```bash
aws --profile coi-nguon-source --endpoint-url "$COI_NGUON_S3_SOURCE" s3 sync s3://genealogy backup-coi-nguon/genealogy/
find backup-coi-nguon -type f -exec shasum -a 256 {} + > backup-coi-nguon.sha256
shasum -a 256 -c backup-coi-nguon.sha256
```

## Khôi phục thử nghiệm

Khôi phục vào dự án Supabase mới, dùng đích riêng cho diễn tập. Dùng migration gốc làm tài liệu để áp dụng lại trigger trên `auth.users` và chính sách trong `storage.objects` nếu gói dump chưa kèm các đối tượng này. Cấu hình Auth, Realtime và Storage trên đích.

```bash
psql --single-transaction --variable ON_ERROR_STOP=1 --file backup-coi-nguon/roles.sql --file backup-coi-nguon/schema.sql --command 'SET session_replication_role = replica' --file backup-coi-nguon/data.sql --dbname "$COI_NGUON_NEW_DB_URL"
aws --profile coi-nguon-restore --endpoint-url "$COI_NGUON_S3_DESTINATION" s3 cp backup-coi-nguon/genealogy/ s3://genealogy/ --recursive
```

Nếu nguồn có thêm bucket hoặc cài đặt Supabase khác, diễn tập thêm cho các bucket đó. Sau khi nạp, xác minh số lượng hồ sơ, gia đình, tệp, checksum, quyền đọc ảnh của tài khoản mẫu và khả năng đăng nhập. Kiểm tra hướng dẫn chính thức về các ngoại lệ vai trò, migration history và cách xử lý metadata Storage trước khi chạy trên bản sao của dự án đang hoạt động. [Sao lưu và khôi phục bằng CLI](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore) · [Tải tệp Storage](https://supabase.com/docs/guides/storage/management/download-objects)

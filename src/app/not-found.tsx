import Link from "next/link";
export default function NotFound() {
  return (
    <main className="standalone">
      <section className="panel detail-panel">
        <h1>Không tìm thấy nội dung</h1>
        <p>Đường dẫn có thể đã thay đổi hoặc hồ sơ không còn được phép xem.</p>
        <Link href="/dashboard" className="button primary">
          Về tổng quan
        </Link>
      </section>
    </main>
  );
}

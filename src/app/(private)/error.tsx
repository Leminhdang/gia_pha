"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <section className="panel empty">
      <h1>Không thể tải gia phả</h1>
      <p>Vui lòng thử tải lại dữ liệu.</p>
      <button className="button primary" onClick={reset}>
        Thử lại
      </button>
    </section>
  );
}

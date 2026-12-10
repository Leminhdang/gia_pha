export default function Loading() {
  return (
    <div aria-label="Đang tải" aria-busy="true">
      <div className="skeleton hero-placeholder" />
      <div className="stat-grid">
        {[1, 2, 3, 4].map((i) => (
          <div className="skeleton" key={i} />
        ))}
      </div>
    </div>
  );
}

"use client";

import { useState, type FormEvent } from "react";
import { dateAt, fromLunar, lunarDate } from "@/lib/lunar";
import { dateLabel } from "./common";

export function LunarConverter() {
  const [direction, setDirection] = useState("solar");
  const [result, setResult] = useState("");
  function convert(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (direction === "solar") {
      const converted = lunarDate(dateAt(String(form.get("date"))));
      setResult(
        `${converted.day}/${converted.month}/${converted.year} âm lịch${converted.leap ? " (tháng nhuận)" : ""}`,
      );
      return;
    }
    const iso = fromLunar({
      day: Number(form.get("day")),
      month: Number(form.get("month")),
      year: Number(form.get("year")),
      leap: form.has("leap"),
    });
    setResult(
      iso ? dateLabel(iso) + " dương lịch" : "Ngày âm lịch này không tồn tại.",
    );
  }

  return (
    <section className="panel detail-panel">
      <h2>Đổi ngày âm và dương lịch</h2>
      <form onSubmit={convert} className="form-stack">
        <label>
          Hướng quy đổi
          <select
            value={direction}
            onChange={(event) => {
              setDirection(event.target.value);
              setResult("");
            }}
          >
            <option value="solar">Dương lịch sang âm lịch</option>
            <option value="lunar">Âm lịch sang dương lịch</option>
          </select>
        </label>
        {direction === "solar" ? (
          <label>
            Ngày dương lịch
            <input
              name="date"
              type="date"
              min="1800-01-01"
              max="2199-12-31"
              required
            />
          </label>
        ) : (
          <div className="form-grid">
            <label>
              Ngày âm lịch
              <input name="day" type="number" min="1" max="30" required />
            </label>
            <label>
              Tháng âm lịch
              <input name="month" type="number" min="1" max="12" required />
            </label>
            <label>
              Năm âm lịch
              <input name="year" type="number" min="1800" max="2199" required />
            </label>
            <label className="check">
              <input name="leap" type="checkbox" /> Tháng nhuận
            </label>
          </div>
        )}
        <div>
          <button className="button secondary">Quy đổi</button>
        </div>
        {result && (
          <p role="status" className="notice">
            {result}
          </p>
        )}
      </form>
    </section>
  );
}

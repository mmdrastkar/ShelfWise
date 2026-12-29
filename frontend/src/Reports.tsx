import { ArrowDownToLine, Printer } from "lucide-react";
import type { Library } from "./model";
export function Reports({
  db,
  fa,
  run,
}: {
  db: Library;
  fa: boolean;
  run: (work: () => Promise<void>) => Promise<void>;
}) {
  const { loans, today } = db;
  const t = (en: string, ir: string) => (fa ? ir : en);
  const empty = <p className="empty">{t("No records", "بدون رکورد")}</p>;
  const monthly = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(today);
    d.setUTCDate(1);
    d.setUTCMonth(d.getUTCMonth() - 5 + i);
    return {
      label: d.toLocaleDateString(fa ? "fa-IR-u-ca-gregory" : "en", {
        month: "short",
        timeZone: "UTC",
      }),
      value: loans.filter((l) =>
        l.borrowed.startsWith(d.toISOString().slice(0, 7)),
      ).length,
    };
  });
  function ranking(items: string[]) {
    const ranked = Object.entries(
      items.reduce<Record<string, number>>((a, v) => {
        a[v] = (a[v] || 0) + 1;
        return a;
      }, {}),
    )
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
    return ranked.length
      ? ranked.map(([title, n]) => (
          <div className="line row" key={title}>
            {title}
            <b>{n}</b>
          </div>
        ))
      : empty;
  }
  return (
    <>
      <div className="actions">
        <button onClick={() => window.print()}>
          <Printer />
          {t("Print / PDF", "چاپ / PDF")}
        </button>
        <button
          onClick={() =>
            run(async () => {
              const write = (await import("write-excel-file")).default;
              await write(
                [
                  [
                    "Book",
                    "Copy",
                    "Borrower",
                    "Issued",
                    "Due",
                    "Returned",
                    "Fine USD",
                  ],
                  ...loans.map((l) => [
                    l.title,
                    String(l.copyId),
                    l.name,
                    l.borrowed,
                    l.due,
                    l.returned || "",
                    String(l.cents / 100),
                  ]),
                ].map((row) => row.map((value) => ({ type: String, value }))),
                { fileName: "ShelfWise.xlsx" },
              );
            })
          }
        >
          <ArrowDownToLine />
          Excel
        </button>
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        <article>
          <h2>{t("Monthly loans", "امانت ماهانه")}</h2>
          <div className="chart">
            {monthly.map((m) => (
              <div key={m.label}>
                {m.value}
                <i
                  style={{
                    height:
                      (130 * m.value) /
                      Math.max(...monthly.map((m) => m.value), 1),
                  }}
                />
                {m.label}
              </div>
            ))}
          </div>
        </article>
        <article>
          <h2>{t("Collection usage", "استفاده از مجموعه")}</h2>
          {[
            t("On-time returns", "بازگشت به‌موقع"),
            t("Copies in use", "نسخه‌های در امانت"),
          ].map((label, i) => {
            const done = loans.filter((x) => x.returned);
            const n = i
              ? loans.filter((l) => !l.returned).length
              : done.filter((l) => l.returned! <= l.due).length;
            const total = i
              ? db.books.reduce((n, b) => n + b.copies, 0)
              : done.length;
            return (
              <div className="metric" key={label}>
                <div className="line">
                  {label}
                  <b>{total ? Math.round((n / total) * 100) + "%" : "—"}</b>
                </div>
                <progress value={n} max={total || 1} />
              </div>
            );
          })}
        </article>
        <article>
          <h2>{t("Most borrowed", "محبوب‌ترین کتاب‌ها")}</h2>
          {ranking(loans.map((l) => l.title))}
        </article>
        <article>
          <h2>{t("Top borrowers", "فعال‌ترین اعضا")}</h2>
          {ranking(loans.map((l) => l.name))}
        </article>
      </div>
    </>
  );
}

import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  LibraryBig,
  LayoutDashboard,
  Users,
  BookOpen,
  Bookmark,
  ArrowLeftRight,
  ChartNoAxesCombined,
  ShieldCheck,
  LogOut,
  Bell,
  Languages,
  Moon,
  Sun,
  Plus,
  Search,
  Clock3,
  BookCheck,
  Star,
  X,
  ChevronRight,
  Sparkles,
  ArrowUpRight,
  ArrowDownToLine,
  Printer,
  Menu,
  ArrowRight,
  BookMarked,
  CircleUserRound,
} from "lucide-react";
import "@fontsource-variable/manrope";
import "@fontsource-variable/vazirmatn";
import "./style.css";
import { api, type Library, type Book, type Loan, type User } from "./model";
const pages = [
  ["Overview", "پیشخوان", LayoutDashboard],
  ["Catalog", "کتابخانه", LibraryBig],
  ["Circulation", "امانت‌ها", ArrowLeftRight],
  ["Reservations", "رزروها", Bookmark],
  ["Members", "اعضا", Users],
  ["Reports", "گزارش‌ها", ChartNoAxesCombined],
  ["Audit log", "رویدادها", ShieldCheck],
] as const;
type Modal = {
  kind: string;
  book?: Book;
  user?: User;
  id?: number;
  label?: string;
};
const logo = (
  <div className="logo">
    <BookOpen strokeWidth={2.4} />
    ShelfWise
  </div>
);
function App() {
  const [fa, setFa] = useState(localStorage.lang === "fa"),
    [light, setLight] = useState(localStorage.theme === "light");
  const t = (en: string, ir: string) => (fa ? ir : en);
  const [db, setDB] = useState<Library>(),
    [demo, setDemo] = useState(false),
    [ready, setReady] = useState(false);
  const [page, setPage] = useState(0),
    [query, setQuery] = useState(""),
    [filter, setFilter] = useState(""),
    [menu, setMenu] = useState(false);
  const [modal, show] = useState<Modal>(),
    [error, fail] = useState(""),
    [busy, setBusy] = useState(false),
    [toast, setToast] = useState("");
  const messages: Record<string, string> = {
    login: t("Check your sign-in details.", "مشخصات ورود را بررسی کنید."),
    invalid: t("Check the required fields.", "فیلدها را بررسی کنید."),
    account: t(
      "Use a unique email and 10+ characters with upper and lowercase, number and symbol.",
      "ایمیل یکتا و رمز حداقل ۱۰ کاراکتر با عدد، نماد، حروف بزرگ و کوچک وارد کنید.",
    ),
    queue: t(
      "No eligible copy. Check the queue and existing loans.",
      "نسخهٔ آزاد، صف و امانت‌های قبلی را بررسی کنید.",
    ),
    busy: t(
      "Resolve open loans, unpaid fees or reservations first.",
      "ابتدا امانت، جریمه یا رزرو فعال را بررسی کنید.",
    ),
    isbn: t("Enter a valid ISBN-13.", "شابک ۱۳ رقمی معتبر وارد کنید."),
    renew: t(
      "Cannot renew overdue, renewed or reserved titles.",
      "تمدید کتاب معوق، رزرو یا تمدید شده ممکن نیست.",
    ),
    conflict: t(
      "Duplicate entry or concurrent change. Refresh and retry.",
      "اطلاعات تکراری یا تغییر هم‌زمان. دوباره بررسی کنید.",
    ),
    forbidden: t("Access denied.", "دسترسی ندارید."),
    missing: t("Record no longer available.", "رکورد موجود نیست."),
  };
  async function run(work: () => Promise<void>) {
    fail("");
    setBusy(true);
    try {
      await work();
    } catch (e) {
      const code = (e as Error).message;
      if (code === "login") {
        setDB(undefined);
        show(undefined);
      }
      fail(
        messages[code] ||
          t(
            "Could not complete request. Please retry.",
            "درخواست انجام نشد. دوباره تلاش کنید.",
          ),
      );
    } finally {
      setBusy(false);
      setReady(true);
    }
  }
  const refresh = async () => setDB(await api("library"));
  useEffect(() => {
    run(async () => {
      const s = await api("session");
      setDemo(s.demo);
      if (s.authenticated) await refresh();
    });
  }, []);
  useEffect(() => {
    document.documentElement.dir = fa ? "rtl" : "ltr";
    document.documentElement.lang = localStorage.lang = fa ? "fa" : "en";
    document.documentElement.dataset.theme = localStorage.theme = light
      ? "light"
      : "dark";
  }, [fa, light]);
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(""), 2500);
      return () => clearTimeout(timer);
    }
  }, [toast]);
  function open(m?: Modal) {
    fail("");
    show(m);
  }
  function go(index: number, f = "") {
    setPage(index);
    setQuery("");
    setFilter(f);
    setMenu(false);
    open();
    window.scrollTo(0, 0);
  }
  function login(data: object) {
    run(async () => {
      await api("login", data);
      await refresh();
      go(0);
    });
  }
  const tools = (
    <>
      <button className="icon" aria-label="Language" onClick={() => setFa(!fa)}>
        <Languages />
        {fa ? "EN" : "فا"}
      </button>
      <button
        className="icon"
        aria-label="Theme"
        onClick={() => setLight(!light)}
      >
        {light ? <Moon /> : <Sun />}
      </button>
    </>
  );
  if (!ready) return <main className="loading">{logo}</main>;
  if (!db)
    return (
      <main className="login">
        <div className="art">
          {logo}
          <div>
            <h1>{t("A home for every story.", "خانه‌ای برای هر داستان")}</h1>
            <p>
              {t(
                "Manage your collection, connect readers and keep books moving.",
                "کتاب‌ها، اعضا و امانت‌ها را یکجا مدیریت کنید.",
              )}
            </p>
          </div>
        </div>
        <div className="signin">
          <div className="tools">{tools}</div>
          <div>
            {logo}
            <h2>{t("Welcome back", "خوش آمدید")}</h2>
            <p>{t("Sign in to your library", "وارد کتابخانه شوید")}</p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                login(Object.fromEntries(new FormData(e.currentTarget)));
              }}
            >
              <label>
                {t("Email address", "ایمیل")}
                <input
                  required
                  name="email"
                  type="email"
                  autoComplete="username"
                />
              </label>
              <label>
                {t("Password", "رمز عبور")}
                <input
                  required
                  name="password"
                  type="password"
                  autoComplete="current-password"
                />
              </label>
              <button className="primary" disabled={busy}>
                {t("Sign in", "ورود")}
                <ArrowRight />
              </button>
            </form>
            {error && <p role="alert">{error}</p>}
            {demo && (
              <>
                <div className="divider">
                  {t("Try a demo workspace", "ورود آزمایشی")}
                </div>
                <div className="demos">
                  {["admin", "desk", "alex"].map((v, i) => (
                    <button
                      key={v}
                      disabled={busy}
                      onClick={() =>
                        login({ email: v + "@shelfwise.test", demo: true })
                      }
                    >
                      {
                        [<ShieldCheck />, <BookMarked />, <CircleUserRound />][
                          i
                        ]
                      }
                      {t(
                        ["Admin", "Librarian", "Member"][i],
                        ["مدیر", "کتابدار", "عضو"][i],
                      )}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </main>
    );
  const { books, people, loans, today, reservations, reviews, notices } = db;
  const me = people.find((p) => p.id === db.me)!,
    staff = me.role !== "Member",
    admin = me.role === "Admin";
  const role = (v: string) =>
    t(
      v,
      (
        { Member: "عضو", Librarian: "کتابدار", Admin: "مدیر" } as Record<
          string,
          string
        >
      )[v],
    );
  const active = loans.filter((l) => !l.returned),
    late = active.filter((l) => l.due < today);
  const date = (s: string) =>
    new Date(s.slice(0, 10) + "T12:00:00Z").toLocaleDateString(
      fa ? "fa-IR" : "en-US",
      { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" },
    );
  const find = (...values: unknown[]) =>
    values
      .join(" ")
      .toLowerCase()
      .includes(
        query
          .trim()
          .replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 1776))
          .toLowerCase(),
      );
  const search = (label: string, options: string[] = []) => (
    <div className="searchbar">
      <label className="search">
        <Search />
        <input
          placeholder={label}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      {options.length > 0 && (
        <select
          aria-label="Filter"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="">{t("All", "همه")}</option>
          {options.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      )}
    </div>
  );
  function act(kind: string, data: object = {}) {
    run(async () => {
      await api("actions/" + kind, data);
      open();
      await refresh();
      setToast(t("Changes saved", "تغییرات ذخیره شد"));
    });
  }
  const empty = (
    <p className="empty">
      {t("No records to display", "رکوردی برای نمایش نیست")}
    </p>
  );
  function cover(b: Book) {
    return b.cover ? (
      <img
        className="cover"
        referrerPolicy="no-referrer"
        src={b.cover}
        alt=""
      />
    ) : (
      <div className={"cover c" + (b.id % 6)}>
        <i />
        <span>{b.title}</span>
        <small>{b.authors[0]}</small>
      </div>
    );
  }
  const cards = (items: Book[]) =>
    items.length ? (
      <div className="shelf">
        {items.map((b) => (
          <button key={b.id} onClick={() => open({ kind: "detail", book: b })}>
            <div>{cover(b)}</div>
            <strong>{b.title}</strong>
            <small>{b.authors.join(", ")}</small>
            <span className="status">
              {b.available} / {b.copies} {t("available", "موجود")}
            </span>
          </button>
        ))}
      </div>
    ) : (
      empty
    );
  const picks = db.picks.map((id) => books.find((b) => b.id === id)!);
  const status = [
    t("Active", "فعال"),
    t("Overdue", "معوق"),
    t("Returned", "بازگشتی"),
    t("Due today", "موعد امروز"),
  ];
  const state = (l: Loan) =>
    l.returned ? 2 : l.due < today ? 1 : l.due === today ? 3 : 0;
  const loanTable = (list: Loan[]) =>
    list.length ? (
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {[
                t("Book", "کتاب"),
                t("Borrower", "گیرنده"),
                t("Due date", "سررسید"),
                t("Status", "وضعیت"),
                t("Action", "عملیات"),
              ].map((x) => (
                <th key={x}>{x}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {list.map((l) => (
              <tr key={l.id}>
                <td>
                  <strong>{l.title}</strong>
                  <small>
                    #{l.copyId} · {date(l.borrowed)}
                  </small>
                </td>
                <td>{l.name}</td>
                <td>{date(l.due)}</td>
                <td>
                  <span className={"status s" + state(l)}>
                    {status[state(l)]}
                  </span>
                </td>
                <td>
                  <div className="actions">
                    {l.returned ? (
                      <>
                        {date(l.returned)}{" "}
                        {l.cents > 0 && (
                          <span>
                            ${(l.cents / 100).toFixed(2)}{" "}
                            {l.paid ? (
                              t("Paid", "پرداخت‌شده")
                            ) : staff ? (
                              <button
                                onClick={() =>
                                  open({
                                    kind: "paid",
                                    id: l.id,
                                    label: l.title,
                                  })
                                }
                              >
                                {t("Record payment", "ثبت پرداخت")}
                              </button>
                            ) : (
                              t("unpaid", "پرداخت نشده")
                            )}
                          </span>
                        )}
                      </>
                    ) : (
                      <>
                        {staff && (
                          <button
                            onClick={() =>
                              open({
                                kind: "return",
                                id: l.id,
                                label: l.title + " · " + l.name,
                              })
                            }
                          >
                            {t("Return", "بازگشت")}
                          </button>
                        )}
                        {!l.renewed && l.due >= today && (
                          <button
                            onClick={() =>
                              open({ kind: "renew", id: l.id, label: l.title })
                            }
                          >
                            {t("Renew", "تمدید")}
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    ) : (
      empty
    );
  const stats: [string, number, typeof Users, number][] = [
    [
      t("Book copies", "نسخه‌های کتاب"),
      books.reduce((a, b) => a + b.copies, 0),
      LibraryBig,
      1,
    ],
    [t("Active loans", "امانت‌های فعال"), active.length, BookCheck, 2],
    staff
      ? [
          t("Members", "اعضا"),
          people.filter((p) => p.role === "Member").length,
          Users,
          4,
        ]
      : [t("Reservations", "رزروها"), reservations.length, Bookmark, 3],
    [t("Overdue", "معوق"), late.length, Clock3, 2],
  ];
  const headings: Record<string, string> = {
    user: t("Member profile", "مشخصات کاربر"),
    book: t("Book details", "مشخصات کتاب"),
    issue: t("New loan", "امانت جدید"),
    "archive-user": t("Archive user?", "کاربر بایگانی شود؟"),
    "archive-book": t("Archive book?", "کتاب بایگانی شود؟"),
    return: t("Confirm return", "تأیید بازگشت"),
    renew: t("Renew for 14 days?", "۱۴ روز تمدید شود؟"),
    paid: t("Mark fine as paid?", "پرداخت جریمه ثبت شود؟"),
    cancel: t("Cancel reservation?", "رزرو لغو شود؟"),
    notifications: t("Notifications", "اعلان‌ها"),
    detail: t("Book details", "جزئیات کتاب"),
  };
  const add = (kind: string, label: string) => (
    <button className="primary" onClick={() => open({ kind })}>
      <Plus />
      {label}
    </button>
  );
  const b = modal?.book,
    u = modal?.user,
    k = modal?.kind;
  const mine = reviews.find((r) => r.bookId === b?.id && r.readerId === me.id);
  const field = (
    name: string,
    title: string,
    value?: string | number,
    type = "text",
    required = true,
  ) => (
    <label>
      {title}
      <input
        name={name}
        required={required}
        defaultValue={value}
        type={type}
        min={type === "number" ? b?.copies || 1 : undefined}
        max={type === "number" ? 100 : undefined}
      />
    </label>
  );
  const button = (kind: string, id: number, label: string) => (
    <button onClick={() => open({ kind, id, label })}>
      {t("Archive", "بایگانی")}
    </button>
  );
  const form = modal && (
    <dialog
      open
      ref={(node) => {
        if (node && !node.matches(":modal")) {
          node.close();
          node.showModal();
        }
      }}
      onCancel={() => open()}
    >
      <div className="line">
        <h2>{headings[modal.kind]}</h2>
        <button className="icon" aria-label="Close" onClick={() => open()}>
          <X />
        </button>
      </div>
      {k === "detail" && b ? (
        <>
          <div className="detail">
            {cover(b)}
            <div>
              <h2>{b.title}</h2>
              <p>{b.authors.join(", ")}</p>
              <p>
                {b.publisher} · {b.isbn}
              </p>
              <p>{b.categories.join(" / ")}</p>
              <b>
                {b.available}/{b.copies} {t("available", "موجود")} · {b.waiting}{" "}
                {t("waiting", "در صف")}
              </b>
            </div>
          </div>
          <div className="actions">
            <button
              className="primary"
              disabled={busy}
              onClick={() => act("reserve", { id: b.id })}
            >
              {t("Reserve", "رزرو")}
            </button>
            {staff && (
              <>
                <button onClick={() => open({ kind: "issue", book: b })}>
                  {t("Check out", "امانت")}
                </button>
                <button onClick={() => open({ kind: "book", book: b })}>
                  {t("Edit", "ویرایش")}
                </button>
                {button("archive-book", b.id, b.title)}
              </>
            )}
          </div>
          <h3>{t("Reader reviews", "نظر خوانندگان")}</h3>
          {reviews
            .filter((r) => r.bookId === b.id)
            .map((r) => (
              <p key={r.readerId}>
                {r.name} · {"★".repeat(r.stars)} {r.comment}
              </p>
            ))}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              act("review", {
                id: b.id,
                stars: Number(data.get("stars")),
                comment: data.get("comment"),
              });
            }}
          >
            <select
              name="stars"
              aria-label="Stars"
              defaultValue={mine?.stars || 5}
            >
              {[5, 4, 3, 2, 1].map((i) => (
                <option key={i} value={i}>
                  {"★".repeat(i)}
                </option>
              ))}
            </select>
            <input
              name="comment"
              maxLength={500}
              defaultValue={mine?.comment}
              placeholder={t("Write a review", "نظر خود را بنویسید")}
            />
            <button disabled={busy}>{t("Save rating", "ثبت امتیاز")}</button>
          </form>
        </>
      ) : k === "notifications" ? (
        <>
          {notices.length
            ? notices.map((n, i) => (
                <p key={i}>
                  {!n.seen ? "● " : ""}
                  {fa ? n.persian : n.text}
                </p>
              ))
            : empty}
          <button onClick={() => act("seen")}>
            {t("Mark as read", "خوانده شد")}
          </button>
        </>
      ) : (
        <form
          key={k}
          onSubmit={(e) => {
            e.preventDefault();
            const values: Record<string, unknown> = Object.fromEntries(
              new FormData(e.currentTarget),
            );
            for (const n of ["readerId", "copies", "id"])
              if (n in values) values[n] = Number(values[n]);
            act(modal.kind, { id: modal.id || u?.id || b?.id || 0, ...values });
          }}
        >
          {k === "book" ? (
            <>
              {field("title", t("Title", "عنوان"), b?.title)}
              {field(
                "authors",
                t("Authors, comma separated", "نویسندگان با ویرگول"),
                b?.authors.join(", "),
              )}
              {field(
                "categories",
                t("Categories, comma separated", "دسته‌ها با ویرگول"),
                b?.categories.join(", "),
              )}
              {field("publisher", t("Publisher", "ناشر"), b?.publisher)}
              <div className="pair">
                {field("isbn", "ISBN-13", b?.isbn)}
                {field(
                  "copies",
                  t("Copies", "تعداد نسخه"),
                  b?.copies || 1,
                  "number",
                )}
              </div>
              {field(
                "cover",
                t("Cover (HTTPS, optional)", "پیوند جلد (اختیاری)"),
                b?.cover,
                "url",
                false,
              )}
            </>
          ) : k === "user" ? (
            <>
              {field("name", t("Full name", "نام و نام خانوادگی"), u?.name)}
              {field("email", t("Email", "ایمیل"), u?.email, "email")}
              {field("phone", t("Phone", "شماره تماس"), u?.phone, "tel")}
              {!u &&
                field(
                  "password",
                  t(
                    "Password · 10+ characters, Aa1!",
                    "رمز عبور · حداقل ۱۰ حرف، Aa1!",
                  ),
                  undefined,
                  "password",
                )}
              {!u && admin ? (
                <select name="role" aria-label="Role">
                  {["Member", "Librarian", "Admin"].map((v) => (
                    <option key={v} value={v}>
                      {role(v)}
                    </option>
                  ))}
                </select>
              ) : (
                <input type="hidden" name="role" value={u?.role || "Member"} />
              )}
            </>
          ) : k === "issue" ? (
            <>
              <label>
                {t("Book", "کتاب")}
                <select required name="id" defaultValue={b?.id || ""}>
                  <option value="">{t("Choose a title", "انتخاب کتاب")}</option>
                  {books
                    .filter((x) => x.available)
                    .map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.title} · {x.available}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                {t("Borrower", "گیرنده")}
                <select required name="readerId" defaultValue="">
                  <option value="">{t("Choose a reader", "انتخاب عضو")}</option>
                  {people.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name} · #{x.id}
                    </option>
                  ))}
                </select>
              </label>
              <p>
                {t(
                  "14 days · $0.25 per late day",
                  "۱۴ روز · روزانه ۲۵ سنت جریمهٔ دیرکرد",
                )}
              </p>
            </>
          ) : (
            <p>{modal.label}</p>
          )}
          <button className="primary" disabled={busy}>
            {k === "issue"
              ? t("Check out", "ثبت امانت")
              : t("Confirm", "تأیید")}
          </button>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
    </dialog>
  );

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
  const reports = (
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
              ? active.length
              : done.filter((l) => l.returned! <= l.due).length;
            const total = i ? Number(stats[0][1]) : done.length;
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
  return (
    <div className="shell">
      {menu && (
        <button
          aria-label="Dismiss"
          className="shade"
          onClick={() => setMenu(false)}
        />
      )}
      <aside className={menu ? "visible" : ""}>
        {logo}
        <nav>
          {pages.map(([en, ir, Icon], i) =>
            i < 4 || (staff && i < 6) || admin ? (
              <button
                key={en}
                className={page === i ? "selected" : ""}
                onClick={() => go(i)}
              >
                <Icon />
                {t(en, ir)}
                {i === 3 && reservations.length > 0 && (
                  <small>{reservations.length}</small>
                )}
              </button>
            ) : null,
          )}
        </nav>
        <div className="profile">
          <span>
            {me.name
              .split(" ")
              .map((s) => s[0])
              .slice(0, 2)
              .join("")}
          </span>
          <div>
            <strong>{me.name}</strong>
            <small>{role(me.role)}</small>
          </div>
          <button
            aria-label="Sign out"
            onClick={() =>
              run(async () => {
                await api("logout", {});
                setDB(undefined);
                go(0);
              })
            }
          >
            <LogOut />
          </button>
        </div>
      </aside>
      <main className="workspace">
        <header>
          <button
            aria-label="Menu"
            className="mobile icon"
            onClick={() => setMenu(true)}
          >
            <Menu />
          </button>
          <h2>{t(pages[page][0], pages[page][1])}</h2>
          <div className="tools">
            {tools}
            <button
              aria-label="Notifications"
              className="icon relative"
              onClick={() => open({ kind: "notifications" })}
            >
              <Bell />
              {notices.some((n) => !n.seen) && <i />}
            </button>
          </div>
        </header>
        <section className="content">
          {error && !modal && <p role="alert">{error}</p>}
          {page === 0 && (
            <>
              <div className="banner">
                <div>
                  <p>{date(today)}</p>
                  <h1>
                    {t("Welcome back, ", "خوش آمدید، ")}
                    {me.name.split(" ")[0]}
                  </h1>
                  <div className="actions">
                    {staff ? (
                      <>
                        {add("issue", t("New loan", "امانت جدید"))}
                        {add("book", t("Add book", "افزودن کتاب"))}
                      </>
                    ) : (
                      <button className="primary" onClick={() => go(1)}>
                        {t("Explore books", "مشاهده کتاب‌ها")}
                        <ArrowRight />
                      </button>
                    )}
                  </div>
                </div>
              </div>
              <div className="stats">
                {stats.map(([label, n, Icon, link], i) => (
                  <button
                    key={i}
                    onClick={() =>
                      go(link, i === 3 ? "late" : i === 1 ? "open" : "")
                    }
                  >
                    <span>
                      <Icon />
                    </span>
                    <div>
                      <small>{label}</small>
                      <b>{n}</b>
                    </div>
                    <ArrowUpRight />
                  </button>
                ))}
              </div>
              {staff ? (
                <article>
                  <div className="line">
                    <h2>{t("Current loans", "امانت‌های جاری")}</h2>
                    <button className="text" onClick={() => go(2)}>
                      {t("View all", "نمایش همه")}
                      <ChevronRight />
                    </button>
                  </div>
                  {loanTable(active.slice(0, 5))}
                </article>
              ) : (
                <>
                  <h2>
                    <Sparkles />
                    {t("Picked for you", "پیشنهاد برای شما")}
                  </h2>
                  {cards(picks)}
                  <article>
                    <h2>{t("My loans", "امانت‌های من")}</h2>
                    {loanTable(active)}
                  </article>
                </>
              )}
            </>
          )}
          {page === 1 && (
            <>
              <div className="line">
                {search(
                  t("Search title, author, ISBN…", "عنوان، نویسنده یا شابک…"),
                  [...new Set(books.flatMap((b) => b.categories))],
                )}
                {staff && add("book", t("Add book", "افزودن کتاب"))}
              </div>
              {cards(
                books.filter(
                  (b) =>
                    find(b.title, ...b.authors, b.publisher, b.isbn) &&
                    (!filter || b.categories.includes(filter)),
                ),
              )}
            </>
          )}
          {page === 2 && (
            <>
              <div className="line">
                {search(t("Search loans…", "جستجوی امانت…"))}
                {staff && add("issue", t("New loan", "امانت جدید"))}
              </div>
              <div className="actions">
                {["", "open", "late", "closed", "fine"].map((v, i) => (
                  <button
                    key={v}
                    className={filter === v ? "selected" : ""}
                    onClick={() => setFilter(v)}
                  >
                    {
                      [
                        t("All", "همه"),
                        status[0],
                        status[1],
                        status[2],
                        t("Unpaid", "بدهی"),
                      ][i]
                    }
                  </button>
                ))}
              </div>
              <article>
                {loanTable(
                  loans.filter(
                    (l) =>
                      find(l.name, l.title, l.copyId) &&
                      (filter === "late"
                        ? state(l) === 1
                        : filter === "closed"
                          ? !!l.returned
                          : filter === "open"
                            ? !l.returned
                            : filter === "fine"
                              ? l.cents && !l.paid
                              : true),
                  ),
                )}
              </article>
            </>
          )}
          {page === 3 && (
            <article>
              {reservations.length
                ? reservations.map((r) => (
                    <div key={r.id} className="line row">
                      <div>
                        <strong>{r.title}</strong>
                        <small>
                          {r.name} · {date(r.created)}
                        </small>
                      </div>
                      <span>
                        {t("Position", "نوبت")} {r.position}{" "}
                        {r.position <=
                          (books.find((b) => b.id === r.bookId)?.available ||
                            0) && t("· Ready", "· آماده")}
                      </span>
                      <button
                        onClick={() =>
                          open({ kind: "cancel", id: r.id, label: r.title })
                        }
                      >
                        {t("Cancel", "لغو")}
                      </button>
                    </div>
                  ))
                : empty}
            </article>
          )}
          {page === 4 && (
            <>
              <div className="line">
                {search(
                  t("Name, email, phone or ID…", "نام، ایمیل، تلفن یا کد…"),
                )}
                {add("user", t("Add member", "افزودن عضو"))}
              </div>
              <article>
                {people
                  .filter((p) => find(p.name, p.phone, p.email, p.id))
                  .map((p) => (
                    <div className="line row" key={p.id}>
                      <div>
                        <strong>
                          {p.name} · #{p.id}
                        </strong>
                        <small>
                          {p.email} · {p.phone}
                        </small>
                      </div>
                      <span>{role(p.role)}</span>
                      <div className="actions">
                        {(admin || p.role === "Member") && (
                          <>
                            <button
                              onClick={() => open({ kind: "user", user: p })}
                            >
                              {t("Edit", "ویرایش")}
                            </button>
                            {p.id !== me.id &&
                              button("archive-user", p.id, p.name)}
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                {!people.some((p) => find(p.name, p.phone, p.email, p.id)) &&
                  empty}
              </article>
            </>
          )}
          {page === 5 && reports}
          {page === 6 && (
            <article>
              {db.audit.map((a, i) => (
                <div className="line row" key={i}>
                  <b>{a.name}</b>
                  <code>
                    {a.action} #{a.target}
                  </code>
                  <small>{a.at.slice(0, 19).replace("T", " ")} UTC</small>
                </div>
              ))}
            </article>
          )}
        </section>
      </main>
      {form}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);

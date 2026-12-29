import { Reports } from "./Reports";
import { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  LibraryBig,
  LayoutDashboard,
  Users,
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
  X,
  ChevronRight,
  Menu,
  ArrowRight,
  BookMarked,
  CircleUserRound,
} from "lucide-react";
import "@fontsource-variable/manrope";
import "@fontsource-variable/vazirmatn";
import "./style.css";
import { api, type Library, type Book, type Loan, type User } from "./model";
const preview = import.meta.env.MODE === "preview";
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
    <svg viewBox="0 0 38 38" aria-hidden="true">
      <path fill="#5bc0de" d="M1 6h8v27H1z" />
      <path fill="#d5e5ed" d="M12 1h8v32h-8z" />
      <path fill="#f4d6b0" d="M21 8l8-2 8 25-8 2z" />
      <path stroke="#0b132b" strokeWidth="1.6" d="M1 12h8m3 14h8m7-1 8-2" />
    </svg>
    ShelfWise
  </div>
);
function App() {
  const [fa, setFa] = useState(localStorage.lang === "fa"),
    [light, setLight] = useState(localStorage.theme !== "dark");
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
    readonly: t(
      "Read-only preview. Run locally to save changes.",
      "پیش‌نمایش فقط خواندنی است. برای ذخیره، نسخهٔ محلی را اجرا کنید.",
    ),
    current: t("Current password is incorrect.", "رمز فعلی درست نیست."),
    different: t("Choose a different password.", "رمز متفاوتی انتخاب کنید."),
    throttled: t(
      "Too many attempts. Try again in five minutes.",
      "تعداد تلاش‌ها زیاد است. پنج دقیقه بعد دوباره امتحان کنید.",
    ),
    login: t("Check your sign-in details.", "مشخصات ورود را بررسی کنید."),
    invalid: t("Check the required fields.", "فیلدها را بررسی کنید."),
    account: t(
      "Use a unique email and at least 10 characters.",
      "ایمیل یکتا و رمز حداقل ۱۰ کاراکتر وارد کنید.",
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
          <img src={import.meta.env.BASE_URL + "editions.svg"} alt="" />
        </div>
        <div className="signin">
          <div className="tools">{tools}</div>
          <div>
            {logo}
            <h2>
              {preview
                ? t("Read-only demo", "دموی فقط خواندنی")
                : t("Library sign in", "ورود به کتابخانه")}
            </h2>
            {!preview && (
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
            )}
            {error && <p role="alert">{error}</p>}
            {demo && (
              <>
                <div className="divider">
                  {t("Explore a demo role", "ورود آزمایشی")}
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
            <footer className="developer-credit" lang="en" dir="ltr">
              <img
                src={import.meta.env.BASE_URL + "kyden.png"}
                width="350"
                height="180"
                alt=""
              />
              <div>
                Built by{" "}
                <a
                  href="https://github.com/mmdrastkar"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Mohammad Rastkar
                </a>{" "}
                ·{" "}
                <strong>
                  <a
                    href="https://www.instagram.com/kydenstudio/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Kyden Studio
                  </a>
                </strong>
              </div>
            </footer>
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
                  <div className="titlecell">
                    <div
                      className={"mini c" + (l.bookId % 6)}
                      aria-hidden="true"
                    >
                      <i />
                    </div>
                    <div>
                      <strong>{l.title}</strong>
                      <small>
                        #{l.copyId} · {date(l.borrowed)}
                      </small>
                    </div>
                  </div>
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
    password: t("Change password", "تغییر رمز عبور"),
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
      ) : k === "password" ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const values = Object.fromEntries(new FormData(e.currentTarget));
            run(async () => {
              await api("password", values);
              setDB(undefined);
              go(0);
              fail(
                t(
                  "Password changed. Sign in again.",
                  "رمز تغییر کرد. دوباره وارد شوید.",
                ),
              );
            });
          }}
        >
          <label>
            {t("Current password", "رمز فعلی")}
            <input
              autoComplete="current-password"
              type="password"
              name="current"
              required
            />
          </label>
          <label>
            {t(
              "New password (10–128 characters)",
              "رمز جدید (۱۰ تا ۱۲۸ کاراکتر)",
            )}
            <input
              autoComplete="new-password"
              type="password"
              name="password"
              minLength={10}
              maxLength={128}
              required
            />
          </label>
          <p>
            {t(
              "All sessions will be signed out.",
              "تمام نشست‌ها بسته می‌شوند.",
            )}
          </p>
          <button className="primary" disabled={busy}>
            {t("Change password", "تغییر رمز عبور")}
          </button>
        </form>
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
                  t("Password · 10+ characters", "رمز عبور · حداقل ۱۰ حرف"),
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
          {!preview &&
            !(
              demo &&
              ["admin", "desk", "alex"].includes(me.email.split("@")[0]) &&
              me.email.endsWith("@shelfwise.test")
            ) && (
              <button
                onClick={() => {
                  setMenu(false);
                  open({ kind: "password" });
                }}
              >
                <CircleUserRound />
                {t("Change password", "تغییر رمز عبور")}
              </button>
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
          <time>{date(today)}</time>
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
          {preview && (
            <div className="line preview">
              <span>
                {t(
                  "Read-only demo · Sample data",
                  "پیش‌نمایش فقط خواندنی · داده‌های نمونه",
                )}
              </span>
              <button
                onClick={() => {
                  setDB(undefined);
                  go(0);
                }}
              >
                {t("Switch role", "تغییر نقش")}
              </button>
            </div>
          )}
          {error && !modal && <p role="alert">{error}</p>}
          {page === 0 && (
            <>
              <div className="line titlebar">
                <h1>
                  {staff
                    ? t("Circulation desk", "میز امانت")
                    : t("My bookshelf", "کتابخانهٔ من")}
                </h1>
                <div className="actions">
                  {staff ? (
                    <>
                      <button onClick={() => open({ kind: "book" })}>
                        {t("Add book", "افزودن کتاب")}
                      </button>
                      {add("issue", t("New loan", "امانت جدید"))}
                    </>
                  ) : (
                    <button className="primary" onClick={() => go(1)}>
                      {t("Browse catalog", "مشاهدهٔ کتاب‌ها")}
                    </button>
                  )}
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
                  {loanTable(
                    [...active]
                      .sort((a, b) => a.due.localeCompare(b.due))
                      .slice(0, 6),
                  )}
                </article>
              ) : (
                <>
                  <h2>{t("Picked for you", "پیشنهاد برای شما")}</h2>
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
          {page === 5 && <Reports db={db} fa={fa} run={run} />}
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

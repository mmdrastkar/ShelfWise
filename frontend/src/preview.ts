// GitHub Pages runs entirely in the browser. No authentication or API secrets.
import type { Library } from "./model";
const names = [
  "Olivia Reed",
  "James Chen",
  "Alex Morgan",
  "Sara Ahmadi",
  "Daniel Lee",
  "Lina Park",
  "Omar Khan",
  "Maya Patel",
  "Noah Hayes",
  "Sam Walker",
  "Ava Kim",
  "Ryan Bell",
];
const titles = [
  ["Dune", "Frank Herbert", "Science fiction", "9780441172719", "Ace"],
  ["Atomic Habits", "James Clear", "Psychology", "9780735211292", "Avery"],
  ["The Midnight Library", "Matt Haig", "Fiction", "9780525559474", "Viking"],
  [
    "Project Hail Mary",
    "Andy Weir",
    "Science fiction",
    "9780593135204",
    "Ballantine",
  ],
  ["Educated", "Tara Westover", "Memoir", "9780399590504", "Random House"],
  ["The Hobbit", "J. R. R. Tolkien", "Fantasy", "9780547928227", "Mariner"],
  ["Clean Code", "Robert C. Martin", "Engineering", "9780132350884", "Pearson"],
  ["Deep Work", "Cal Newport", "Psychology", "9781455586691", "Grand Central"],
  [
    "The Pragmatic Programmer",
    "David Thomas, Andrew Hunt",
    "Engineering",
    "9780135957059",
    "Pearson",
  ],
  ["The Martian", "Andy Weir", "Science fiction", "9780553418026", "Crown"],
  ["The Alchemist", "Paulo Coelho", "Fiction", "9780062315007", "HarperOne"],
  [
    "The Great Gatsby",
    "F. Scott Fitzgerald",
    "Fiction",
    "9780743273565",
    "Scribner",
  ],
];
const date = (offset: number) =>
  new Date(Date.now() + 86400000 * offset).toISOString().slice(0, 10);
let me = 1;
function snapshot(): Library {
  const people = names.map((name, i) => ({
    id: i + 1,
    name,
    email: (["admin", "desk", "alex"][i] || "reader" + i) + "@shelfwise.test",
    role: ["Admin", "Librarian"][i] || "Member",
    phone: "555-010" + i,
  }));
  const books = titles.map(([title, author, category, isbn, publisher], i) => ({
    id: i + 1,
    title,
    isbn,
    publisher,
    cover: "",
    authors: author.split(", "),
    categories: [category],
    copies: 3,
    available: i < 8 ? 2 : 3,
    waiting: i === 2 ? 1 : 0,
  }));
  const loans = Array.from({ length: 56 }, (_, i) => {
    const n = i % 12,
      readerId = 3 + (i % 10),
      days = [0, 1, 3, 8, 12, 14, 16, 20][i] || i * 3;
    return {
      id: i + 1,
      title: books[n].title,
      readerId,
      bookId: n + 1,
      name: names[readerId - 1],
      copyId: 3 * n + (i < 8 ? 1 : 2),
      borrowed: date(-days),
      due: date(14 - days),
      returned: i < 8 ? null : date(10 - days),
      renewed: false,
      paid: false,
      cents: 0,
    };
  });
  return {
    me,
    today: date(0),
    people: people.filter((u) => me !== 3 || u.id === 3),
    books,
    loans: loans.filter((l) => me !== 3 || l.readerId === me),
    reviews: [],
    audit: [],
    notices: [],
    picks: [4, 3, 6, 2, 8, 11],
    reservations:
      me === 3
        ? []
        : [
            {
              id: 1,
              readerId: 6,
              name: names[5],
              bookId: 3,
              title: titles[2][0],
              position: 1,
              created: date(-2),
            },
          ],
  };
}
export function preview(path: string, body?: object) {
  if (path === "session") return { demo: true, authenticated: false };
  if (path === "library") return snapshot();
  if (path === "logout") return;
  if (path === "login") {
    const email = (body as { email: string }).email;
    me = email.startsWith("desk") ? 2 : email.startsWith("alex") ? 3 : 1;
    return;
  }
  throw Error("readonly");
}

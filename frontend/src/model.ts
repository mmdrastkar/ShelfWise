export type User = {
  id: number;
  name: string;
  email: string;
  role: string;
  phone: string;
};
export type Book = {
  id: number;
  title: string;
  authors: string[];
  categories: string[];
  isbn: string;
  publisher: string;
  cover: string;
  available: number;
  copies: number;
  waiting: number;
};
export type Loan = {
  id: number;
  title: string;
  bookId: number;
  readerId: number;
  copyId: number;
  name: string;
  borrowed: string;
  due: string;
  returned: string | null;
  renewed: boolean;
  paid: boolean;
  cents: number;
};
export type Library = {
  today: string;
  me: number;
  people: User[];
  books: Book[];
  loans: Loan[];
  picks: number[];
  reservations: {
    id: number;
    readerId: number;
    name: string;
    bookId: number;
    title: string;
    position: number;
    created: string;
  }[];
  reviews: {
    readerId: number;
    bookId: number;
    name: string;
    stars: number;
    comment: string;
  }[];
  notices: { text: string; persian: string; seen: boolean }[];
  audit: { at: string; name: string; action: string; target: number }[];
};
export async function api(path: string, body?: object) {
  if (import.meta.env.MODE === "preview")
    return (await import("./preview")).preview(path, body);
  const response = await fetch(
    "/api/" + path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-ShelfWise": "1" },
          body: JSON.stringify(body),
        }
      : {},
  );
  if (!response.ok)
    throw Error(
      response.status === 401
        ? "login"
        : (await response.json().catch(() => ({}))).error || "error",
    );
  return response.status === 204 || !response.headers.get("content-type")
    ? null
    : response.json();
}

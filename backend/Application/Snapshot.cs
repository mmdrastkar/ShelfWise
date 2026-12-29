using Microsoft.EntityFrameworkCore;
using Microsoft.AspNetCore.Identity;
public static class Snapshot
{
    public static async Task<IResult> Read(Library db, HttpContext ctx, UserManager<Reader> users)
    {
        var me = int.Parse(users.GetUserId(ctx.User)!);
        var admin = ctx.User.IsInRole("Admin");
        var staff = admin || ctx.User.IsInRole("Librarian");
        var people = await (from u in db.Users
                            join ur in db.UserRoles on u.Id equals ur.UserId
                            join role in db.Roles on ur.RoleId equals role.Id
                            where !u.Archived && (staff || u.Id == me)
                            select new { u.Id, u.Name, u.Email, phone = u.PhoneNumber, role = role.Name }).ToListAsync();
        var books = await db.Books.AsNoTracking().AsSplitQuery().Where(b => !b.Archived).OrderBy(b => b.Id).Select(b => new
        {
            b.Id,
            b.Title,
            b.Isbn,
            b.Cover,
            publisher = b.Publisher.Name,
            authors = b.Authors.Select(a => a.Name).ToArray(),
            categories = b.Categories.Select(a => a.Name).ToArray(),
            tags = b.Categories.Select(a => a.Id).ToArray(),
            copies = b.Copies.Count,
            available = b.Copies.Count - db.Loans.Count(l => l.Copy.BookId == b.Id && l.Returned == null),
            waiting = db.Reservations.Count(r => r.BookId == b.Id && !r.Closed)
        }).ToListAsync();
        var loans = await db.Loans.Where(l => staff || l.ReaderId == me).OrderByDescending(l => l.Borrowed).ThenByDescending(l => l.Id)
            .Select(l => new
            {
                l.Id,
                l.CopyId,
                l.Copy.BookId,
                l.Copy.Book.Title,
                l.ReaderId,
                l.Reader.Name,
                l.Borrowed,
                l.Due,
                l.Returned,
                l.Renewed,
                cents = l.Fine == null ? 0 : l.Fine.Cents,
                paid = l.Fine != null && l.Fine.Paid
            }).ToListAsync();
        var reservations = await db.Reservations.Where(r => !r.Closed && (staff || r.ReaderId == me)).OrderBy(r => r.Id)
            .Select(r => new
            {
                r.Id,
                r.BookId,
                r.Book.Title,
                r.ReaderId,
                r.Reader.Name,
                r.Created,
                position = db.Reservations.Count(q => q.BookId == r.BookId && !q.Closed && q.Id <= r.Id)
            }).ToListAsync();
        var reviews = await db.Reviews.Where(r => !r.Book.Archived).Select(r => new { r.BookId, r.ReaderId, r.Reader.Name, r.Stars, r.Comment }).ToListAsync();
        var ratings = reviews.Select(r => new Rating(r.ReaderId, r.BookId, r.Stars / 5d)).ToList();
        var history = await db.Loans.Where(x => !x.Copy.Book.Archived).Select(x => new { x.ReaderId, x.Copy.BookId }).Distinct().ToListAsync();
        ratings.AddRange(history.Where(h => !reviews.Any(r => r.ReaderId == h.ReaderId && r.BookId == h.BookId)).Select(h => new Rating(h.ReaderId, h.BookId, 0.6)));
        var picks = Recommender.Rank(me, books.ToDictionary(b => b.Id, b => b.tags), ratings).Take(6).Select(s => s.Id);
        var notices = await db.Notices.Where(n => n.ReaderId == me).OrderByDescending(n => n.Id).Take(30).Select(n => new { n.Text, n.Persian, n.Seen }).ToListAsync();
        var audit = await db.Audits.Where(a => admin).OrderByDescending(a => a.Id).Take(100).Select(a => new { a.At, a.Reader.Name, a.Action, a.Target }).ToListAsync();
        return Results.Ok(new { me, people, books, loans, reservations, reviews, picks, notices, audit, today = DateOnly.FromDateTime(DateTime.UtcNow) });
    }
}

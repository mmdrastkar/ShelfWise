using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using System.ComponentModel.DataAnnotations;

public record Command(int Id = 0, int ReaderId = 0, string Name = "", string Phone = "", string Email = "", string Password = "", string Role = "Member",
    string Title = "", string Isbn = "", string Authors = "", string Categories = "", string Publisher = "", string Cover = "", int Copies = 1, int Stars = 0, string Comment = "");
public class Rule(string message) : Exception(message);
public class Commands(Library db, UserManager<Reader> users)
{
    static void Require(bool ok, string code = "invalid") { if (!ok) throw new Rule(code); }
    static string Valid(string? value, int max = 140)
    {
        Require(!string.IsNullOrWhiteSpace(value) && value.Trim().Length <= max);
        return value!.Trim();
    }
    static void Identity(IdentityResult result) { Require(result.Succeeded, "account"); }
    async Task<T> NamedItem<T>(string name) where T : Named, new()
    {
        name = Valid(name);
        return db.Set<T>().Local.FirstOrDefault(x => x.Name.Equals(name, StringComparison.OrdinalIgnoreCase))
          ?? await db.Set<T>().FirstOrDefaultAsync(x => x.Name == name) ?? db.Add(new T { Name = name }).Entity;
    }
    async Task<List<T>> Names<T>(string value) where T : Named, new()
    {
        var result = new List<T>();
        foreach (var item in Valid(value, 500).Replace('،', ',').Split(',', StringSplitOptions.RemoveEmptyEntries))
            result.Add(await NamedItem<T>(item));
        Require(result.Count > 0);
        return result.Distinct().ToList();
    }
    async Task<Reader> Active(int id) => await db.Users.FirstOrDefaultAsync(u => u.Id == id && !u.Archived) ?? throw new Rule("missing");
    async Task<Book> Find(int id) => await db.Books.Include(x => x.Authors).Include(x => x.Categories).Include(x => x.Copies)
        .AsSplitQuery().FirstOrDefaultAsync(x => x.Id == id && !x.Archived) ?? throw new Rule("missing");
    void Notify(int id, string text, string fa) => db.Notices.Add(new Notice { ReaderId = id, Text = text, Persian = fa });

    public async Task Execute(string action, Command c, int actor, bool staff, bool admin)
    {
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var target = c.Id;
        switch (action)
        {
            case "user" when staff:
                {
                    var u = c.Id == 0 ? new Reader() : await Active(c.Id);
                    if (c.Id != 0) Require(await users.IsInRoleAsync(u, "Member") || admin, "forbidden");
                    Require(c.Role == "Member" || (admin && c.Role is "Admin" or "Librarian"), "forbidden");
                    u.Name = Valid(c.Name, 80);
                    u.Email = Valid(c.Email, 180);
                    Require(new EmailAddressAttribute().IsValid(u.Email));
                    u.UserName = u.Email;
                    u.PhoneNumber = Valid(c.Phone, 24);
                    if (c.Id == 0)
                    {
                        Identity(await users.CreateAsync(u, Valid(c.Password, 128)));
                        Identity(await users.AddToRoleAsync(u, c.Role));
                    }
                    else
                    {
                        Require(await users.IsInRoleAsync(u, c.Role));
                        Identity(await users.UpdateAsync(u));
                    }
                    target = u.Id;
                    break;
                }
            case "archive-user" when staff:
                {
                    var u = await Active(c.Id);
                    Require(u.Id != actor && (admin || await users.IsInRoleAsync(u, "Member")), "forbidden");
                    Require(!await db.Loans.AnyAsync(x => x.ReaderId == u.Id && (x.Returned == null || x.Fine != null && !x.Fine.Paid))
                     && !await db.Reservations.AnyAsync(x => x.ReaderId == u.Id && !x.Closed), "busy");
                    u.Archived = true;
                    Identity(await users.UpdateSecurityStampAsync(u));
                    break;
                }
            case "book" when staff:
                {
                    var b = c.Id == 0 ? new Book() : await Find(c.Id);
                    b.Title = Valid(c.Title, 160);
                    b.Isbn = Valid(c.Isbn, 13);
                    Require(Policy.IsIsbn(b.Isbn), "isbn");
                    Require(c.Cover != null && (c.Cover == "" || c.Cover.Length <= 500 && Uri.TryCreate(c.Cover, UriKind.Absolute, out var uri) && uri.Scheme == "https"));
                    b.Cover = c.Cover!;
                    b.Publisher = await NamedItem<Publisher>(c.Publisher);
                    b.Authors = await Names<Author>(c.Authors);
                    b.Categories = await Names<Category>(c.Categories);
                    Require(c.Copies >= Math.Max(1, b.Copies.Count) && c.Copies <= 100);
                    while (b.Copies.Count < c.Copies) b.Copies.Add(new Copy());
                    if (c.Id == 0) db.Add(b);
                    await db.SaveChangesAsync();
                    target = b.Id;
                    break;
                }
            case "archive-book" when staff:
                {
                    var b = await Find(c.Id);
                    Require(!await db.Loans.AnyAsync(x => x.Copy.BookId == b.Id && x.Returned == null)
                       && !await db.Reservations.AnyAsync(x => x.BookId == b.Id && !x.Closed), "busy");
                    b.Archived = true;
                    break;
                }
            case "issue" when staff:
                {
                    await Active(c.ReaderId);
                    var b = await Find(c.Id);
                    var held = await db.Loans.Where(x => x.Copy.BookId == c.Id && x.Returned == null).ToListAsync();
                    var available = b.Copies.Where(x => held.All(l => l.CopyId != x.Id)).OrderBy(x => x.Id).ToList();
                    var queue = await db.Reservations.Where(x => x.BookId == b.Id && !x.Closed).OrderBy(x => x.Id).ToListAsync();
                    Require(!held.Any(x => x.ReaderId == c.ReaderId) && Policy.CanIssue(c.ReaderId, queue.Select(x => x.ReaderId), available.Count), "queue");
                    var own = queue.Find(x => x.ReaderId == c.ReaderId);
                    if (own != null) own.Closed = true;
                    var loan = new Loan { ReaderId = c.ReaderId, Copy = available[0], Borrowed = today, Due = today.AddDays(Policy.Days) };
                    db.Add(loan);
                    Notify(c.ReaderId, "Checked out · " + b.Title, "ثبت امانت · " + b.Title);
                    await db.SaveChangesAsync();
                    target = loan.Id;
                    break;
                }
            case "return" when staff:
            case "renew":
                {
                    var l = await db.Loans.Include(l => l.Copy).ThenInclude(x => x.Book).SingleOrDefaultAsync(x => x.Id == c.Id && x.Returned == null && (staff || x.ReaderId == actor)) ?? throw new Rule("missing");
                    var next = await db.Reservations.Where(r => r.BookId == l.Copy.BookId && !r.Closed).OrderBy(r => r.Id).ToListAsync();
                    if (action == "renew")
                    {
                        Require(Policy.CanRenew(l, today, next.Count > 0), "renew");
                        l.Due = l.Due.AddDays(Policy.Days);
                        l.Renewed = true;
                    }
                    else
                    {
                        l.Returned = today;
                        int fee = Policy.Fee(l.Due, today);
                        if (fee > 0) l.Fine = new Fine { Cents = fee };
                        var free = l.Copy.BookId;
                        int index = await db.Copies.CountAsync(x => x.BookId == free) - await db.Loans.CountAsync(x => x.Copy.BookId == free && x.Returned == null);
                        if (next.Count > index) Notify(next[index].ReaderId, "Available · " + l.Copy.Book.Title, "آمادهٔ دریافت · " + l.Copy.Book.Title);
                    }
                    break;
                }
            case "paid" when staff:
                {
                    var fine = await db.Set<Fine>().SingleOrDefaultAsync(f => f.LoanId == c.Id && !f.Paid) ?? throw new Rule("missing");
                    fine.Paid = true; break;
                }
            case "reserve":
                {
                    await Find(c.Id);
                    Require(!await db.Loans.AnyAsync(l => l.Copy.BookId == c.Id && l.Returned == null && l.ReaderId == actor), "busy");
                    db.Add(new Reservation { ReaderId = actor, BookId = c.Id }); break;
                }
            case "cancel":
                {
                    var r = await db.Reservations.SingleOrDefaultAsync(x => x.Id == c.Id && !x.Closed && (staff || x.ReaderId == actor)) ?? throw new Rule("missing");
                    r.Closed = true; break;
                }
            case "review":
                {
                    await Find(c.Id);
                    Require(c.Stars is >= 1 and <= 5 && c.Comment != null && c.Comment.Length <= 500);
                    var review = await db.Reviews.SingleOrDefaultAsync(x => x.BookId == c.Id && x.ReaderId == actor)
                     ?? db.Reviews.Add(new Review { ReaderId = actor, BookId = c.Id }).Entity;
                    review.Stars = c.Stars;
                    review.Comment = c.Comment!.Trim();
                    break;
                }
            case "seen": await db.Notices.Where(x => x.ReaderId == actor).ExecuteUpdateAsync(s => s.SetProperty(x => x.Seen, true)); break;
            default: throw new Rule("forbidden");
        }
        db.Add(new Audit { ReaderId = actor, Action = action, Target = target });
        await db.SaveChangesAsync();
    }
}

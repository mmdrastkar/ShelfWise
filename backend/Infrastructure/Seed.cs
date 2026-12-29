using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
public static class Seed
{
    public static readonly string[] Accounts = ["admin@shelfwise.test", "desk@shelfwise.test", "alex@shelfwise.test"];
    public static async Task Run(IServiceProvider services, bool demo, string? password)
    {
        var db = services.GetRequiredService<Library>();
        if (await db.Users.AnyAsync()) return;
        if (string.IsNullOrEmpty(password)) throw new Exception("Set SEED_PASSWORD");
        var roles = services.GetRequiredService<RoleManager<IdentityRole<int>>>();
        var users = services.GetRequiredService<UserManager<Reader>>();
        string[] names = ["Admin", "Librarian", "Member"];
        await using var tx = await db.Database.BeginTransactionAsync();
        foreach (var role in names) await roles.CreateAsync(new IdentityRole<int>(role));
        string[] people = ["Olivia Reed", "James Chen", "Alex Morgan", "Sara Ahmadi", "Daniel Lee", "Lina Park", "Omar Khan", "Maya Patel", "Noah Hayes", "Sam Walker", "Ava Kim", "Ryan Bell"];
        var readers = new List<Reader>();
        for (var i = 0; i < (demo ? people.Length : 1); i++)
        {
            var email = i < 3 ? Accounts[i] : "reader" + i + "@shelfwise.test";
            var user = new Reader { Name = people[i], Email = email, UserName = email, PhoneNumber = "555-010" + i };
            if (!(await users.CreateAsync(user, password)).Succeeded || !(await users.AddToRoleAsync(user, names[Math.Min(i, 2)])).Succeeded) throw new Exception("Check initial password and roles");
            readers.Add(user);
        }
        if (demo)
        {
            var cmd = new Commands(db, users);
            string[] titles = [
            "Dune|Frank Herbert|Science fiction|9780441172719|Ace",
        "Atomic Habits|James Clear|Psychology|9780735211292|Avery",
        "The Midnight Library|Matt Haig|Fiction|9780525559474|Viking",
        "Project Hail Mary|Andy Weir|Science fiction|9780593135204|Ballantine",
        "Educated|Tara Westover|Memoir|9780399590504|Random House",
        "The Hobbit|J. R. R. Tolkien|Fantasy|9780547928227|Mariner",
        "Clean Code|Robert C. Martin|Engineering|9780132350884|Pearson",
        "Deep Work|Cal Newport|Psychology|9781455586691|Grand Central",
        "The Pragmatic Programmer|David Thomas, Andrew Hunt|Engineering|9780135957059|Pearson",
        "The Martian|Andy Weir|Science fiction|9780553418026|Crown",
        "The Alchemist|Paulo Coelho|Fiction|9780062315007|HarperOne",
        "The Great Gatsby|F. Scott Fitzgerald|Fiction|9780743273565|Scribner"];
            foreach (var row in titles)
            {
                var s = row.Split('|');
                await cmd.Execute("book", new Command(Title: s[0], Authors: s[1], Categories: s[2], Isbn: s[3], Publisher: s[4], Copies: 3), readers[0].Id, true, true);
            }
            var books = await db.Books.Include(b => b.Copies).OrderBy(b => b.Id).ToListAsync();
            var today = DateOnly.FromDateTime(DateTime.UtcNow);
            for (int i = 0; i < 48; i++)
            {
                var start = today.AddDays(-18 - i * 3);
                db.Add(new Loan { Copy = books[i % 12].Copies[1], Reader = readers[2 + i % 10], Borrowed = start, Due = start.AddDays(14), Returned = start.AddDays(6 + i % 9) });
            }
            int[] offsets = [0, 1, 3, 8, 12, 14, 16, 20];
            for (int i = 0; i < 8; i++)
            {
                var start = today.AddDays(-offsets[i]);
                db.Add(new Loan { Copy = books[i].Copies[0], Reader = readers[i + 2], Borrowed = start, Due = start.AddDays(14) });
                db.Add(new Review { Reader = readers[i + 2], Book = books[i], Stars = 4 + i % 2 });
            }
            db.Add(new Reservation { Book = books[2], Reader = readers[5] });
            await db.SaveChangesAsync();
        }
        await tx.CommitAsync();
    }
}

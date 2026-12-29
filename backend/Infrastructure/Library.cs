using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

public class Library(DbContextOptions<Library> options) : IdentityDbContext<Reader, IdentityRole<int>, int>(options)
{
    public DbSet<Book> Books => Set<Book>();
    public DbSet<Loan> Loans => Set<Loan>();
    public DbSet<Reservation> Reservations => Set<Reservation>();
    public DbSet<Copy> Copies => Set<Copy>();
    public DbSet<Review> Reviews => Set<Review>();
    public DbSet<Notice> Notices => Set<Notice>();
    public DbSet<Audit> Audits => Set<Audit>();
    protected override void OnModelCreating(ModelBuilder b)
    {
        base.OnModelCreating(b);
        b.Entity<Publisher>().HasIndex(x => x.Name).IsUnique();
        b.Entity<Category>().HasIndex(x => x.Name).IsUnique();
        b.Entity<Author>().HasIndex(x => x.Name).IsUnique();
        b.Entity<Book>().HasMany(x => x.Authors).WithMany().UsingEntity("BookAuthors");
        b.Entity<Book>().HasMany(x => x.Categories).WithMany().UsingEntity("BookCategories");
        b.Entity<Book>().HasIndex(x => x.Isbn).IsUnique().HasFilter("[Archived]=0");
        b.Entity<Loan>().HasIndex(x => x.CopyId).IsUnique().HasFilter("[Returned] IS NULL");
        b.Entity<Loan>().ToTable(t => t.HasCheckConstraint("CK_Dates", "[Due]>=[Borrowed] AND ([Returned] IS NULL OR [Returned]>=[Borrowed])"));
        b.Entity<Reservation>().HasIndex(x => new { x.BookId, x.ReaderId }).IsUnique().HasFilter("[Closed]=0");
        b.Entity<Review>().HasIndex(x => new { x.BookId, x.ReaderId }).IsUnique();
        b.Entity<Review>().ToTable(t => t.HasCheckConstraint("CK_Stars", "[Stars] BETWEEN 1 AND 5"));
        b.Entity<IdentityUserRole<int>>().HasIndex(x => x.UserId).IsUnique();
    }
}

using Microsoft.AspNetCore.Identity;
using System.ComponentModel.DataAnnotations;

public sealed class Reader : IdentityUser<int>
{
    [MaxLength(80)] public string Name { get; set; } = "";
    public bool Archived { get; set; }
}
public abstract class Named
{
    public int Id { get; set; }
    [MaxLength(140)] public string Name { get; set; } = "";
}
public sealed class Author : Named { }
public sealed class Category : Named { }
public sealed class Publisher : Named { }
public sealed class Book
{
    public int Id { get; set; }
    [MaxLength(160)] public string Title { get; set; } = "";
    [MaxLength(13)] public string Isbn { get; set; } = "";
    [MaxLength(500)] public string Cover { get; set; } = "";
    public Publisher Publisher { get; set; } = null!;
    public List<Author> Authors { get; set; } = [];
    public List<Category> Categories { get; set; } = [];
    public List<Copy> Copies { get; set; } = [];
    public bool Archived { get; set; }
}
public sealed class Copy
{
    public int Id { get; set; }
    public int BookId { get; set; }
    public Book Book { get; set; } = null!;
}
public abstract class Activity
{
    public int Id { get; set; }
    public int ReaderId { get; set; }
    public Reader Reader { get; set; } = null!;
}
public sealed class Loan : Activity
{
    public int CopyId { get; set; }
    public Copy Copy { get; set; } = null!;
    public DateOnly Borrowed { get; set; }
    public DateOnly Due { get; set; }
    public DateOnly? Returned { get; set; }
    public bool Renewed { get; set; }
    public Fine? Fine { get; set; }
}
public sealed class Fine
{
    [Key] public int LoanId { get; set; }
    public int Cents { get; set; }
    public bool Paid { get; set; }
}
public sealed class Reservation : Activity
{
    public int BookId { get; set; }
    public Book Book { get; set; } = null!;
    public DateTime Created { get; set; } = DateTime.UtcNow;
    public bool Closed { get; set; }
}
public sealed class Review : Activity
{
    public int BookId { get; set; }
    public Book Book { get; set; } = null!;
    public int Stars { get; set; }
    [MaxLength(500)] public string Comment { get; set; } = "";
}
public sealed class Notice : Activity
{
    public string Text { get; set; } = "";
    public string Persian { get; set; } = "";
    public bool Seen { get; set; }
}
public sealed class Audit : Activity
{
    public DateTime At { get; set; } = DateTime.UtcNow;
    public string Action { get; set; } = "";
    public int Target { get; set; }
}

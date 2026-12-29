using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Data.SqlClient;
using System.Data;
using System.Threading.RateLimiting;
var builder = WebApplication.CreateBuilder(args);
var config = builder.Configuration;
var demo = config.GetValue<bool>("DEMO");
var connection = new SqlConnectionStringBuilder { DataSource = config["DB_HOST"] ?? "127.0.0.1,15439", InitialCatalog = config.GetValue<bool>("TEST_DB") ? "ShelfWiseTests" : "ShelfWise", UserID = "sa", Password = config["DB_PASSWORD"] ?? throw new Exception("Set DB_PASSWORD"), TrustServerCertificate = true };
builder.Services.AddDbContext<Library>(o => o.UseSqlServer(connection.ConnectionString));
builder.Services.AddIdentity<Reader, IdentityRole<int>>(o => { o.Password.RequiredLength = 10; o.User.RequireUniqueEmail = true; }).AddEntityFrameworkStores<Library>().AddDefaultTokenProviders();
builder.Services.Configure<SecurityStampValidatorOptions>(o => o.ValidationInterval = TimeSpan.Zero);
builder.Services.ConfigureApplicationCookie(o =>
{
    o.Cookie.Name = "shelfwise";
    o.Cookie.SameSite = SameSiteMode.Strict;
    o.Events.OnRedirectToLogin = c => { c.Response.StatusCode = 401; return Task.CompletedTask; };
    o.Events.OnRedirectToAccessDenied = c => { c.Response.StatusCode = 403; return Task.CompletedTask; };
});
builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = 429;
    o.AddPolicy("login", ctx => RateLimitPartition.GetFixedWindowLimiter(ctx.Connection.RemoteIpAddress?.ToString() ?? "local", _ => new FixedWindowRateLimiterOptions { PermitLimit = 30, Window = TimeSpan.FromMinutes(1) }));
});
builder.Services.AddAuthorization();
builder.Services.AddScoped<Commands>();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();
var app = builder.Build();
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<Library>();
    if (args.Contains("--schema")) { File.WriteAllText("../database/schema.sql", db.Database.GenerateCreateScript()); return; }
    await db.Database.EnsureCreatedAsync();
    await Seed.Run(scope.ServiceProvider, demo, config["SEED_PASSWORD"]);
}
app.UseDefaultFiles();
app.UseStaticFiles();
app.UseSwagger();
app.UseSwaggerUI(o => o.UseRequestInterceptor("(r) => { r.headers[\u0027X-ShelfWise\u0027] = \u00271\u0027; return r; }"));
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();
app.Use(async (ctx, next) =>
{
    if (ctx.Request.Method == "POST" && ctx.Request.Headers["X-ShelfWise"] != "1") { ctx.Response.StatusCode = 403; return; }
    ctx.Response.Headers.CacheControl = "no-store";
    await next();
});
app.MapGet("/api/session", (HttpContext ctx) => new { demo, authenticated = ctx.User.Identity!.IsAuthenticated });
app.MapPost("/api/login", async (Login login, SignInManager<Reader> sign) =>
{
    var user = await sign.UserManager.FindByNameAsync(login.Email ?? "");
    if (user == null || user.Archived) return Results.Unauthorized();
    if (demo && login.Demo && Seed.Accounts.Contains(user.Email))
    {
        await sign.SignInAsync(user, false); return Results.Ok();
    }
    return (await sign.PasswordSignInAsync(user, login.Password ?? "", false, true)).Succeeded ? Results.Ok() : Results.Unauthorized();
}).RequireRateLimiting("login");
app.MapPost("/api/logout", async (SignInManager<Reader> sign) => await sign.SignOutAsync());
app.MapGet("/api/library", Snapshot.Read).RequireAuthorization();
app.MapPost("/api/actions/{action}", async (string action, Command command, Commands commands, Library db, HttpContext ctx, UserManager<Reader> users) =>
{
    var admin = ctx.User.IsInRole("Admin");
    var staff = admin || ctx.User.IsInRole("Librarian");
    var id = int.Parse(users.GetUserId(ctx.User)!);
    try
    {
        await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable);
        await commands.Execute(action, command, id, staff, admin);
        await tx.CommitAsync();
        return Results.NoContent();
    }
    catch (Rule e) { return Results.Json(new { error = e.Message }, statusCode: e.Message == "forbidden" ? 403 : 400); }
    catch (DbUpdateException) { return Results.Conflict(new { error = "conflict" }); }
    catch (SqlException e) when (e.Number == 1205) { return Results.Conflict(new { error = "conflict" }); }
}).RequireAuthorization();
app.Run();
record Login(string Email, string? Password, bool Demo = false);

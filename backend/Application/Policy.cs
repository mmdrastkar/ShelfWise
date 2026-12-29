public static class Policy
{
    public const int Days = 14;
    public static int Fee(DateOnly due, DateOnly returned) => Math.Max(0, returned.DayNumber - due.DayNumber) * 25;
    public static bool CanRenew(Loan loan, DateOnly today, bool waiting) =>
        loan.Returned == null && !loan.Renewed && loan.Due >= today && !waiting;
    public static bool CanIssue(int reader, IEnumerable<int> queue, int available)
    {
        if (available <= 0) return false;
        var reserved = queue.Take(available).ToArray();
        return reserved.Length < available || reserved.Contains(reader);
    }
    public static bool IsIsbn(string value)
    {
        if (value.Length != 13 || !value.All(char.IsAsciiDigit)) return false;
        return value.Select((c, i) => (c - '0') * (i % 2 == 0 ? 1 : 3)).Sum() % 10 == 0;
    }
}

public record Rating(int User, int Book, double Value);
public record Suggestion(int Id, double Score);
public static class Recommender
{
    public static double Cosine(Dictionary<int, double> a, Dictionary<int, double> b)
    {
        double norm = Math.Sqrt(a.Values.Sum(x => x * x) * b.Values.Sum(x => x * x));
        return norm == 0 ? 0 : a.Sum(p => p.Value * b.GetValueOrDefault(p.Key)) / norm;
    }
    public static List<Suggestion> Rank(int user, Dictionary<int, int[]> tags, List<Rating> data, double contentWeight = 0.5)
    {
        var vectors = data.GroupBy(x => x.User).ToDictionary(g => g.Key, g => g.ToDictionary(x => x.Book, x => x.Value));
        var own = vectors.GetValueOrDefault(user, []);
        var profile = own.SelectMany(p => tags.GetValueOrDefault(p.Key, []).Select(t => (tag: t, p.Value)))
            .GroupBy(x => x.tag).ToDictionary(g => g.Key, g => g.Sum(x => x.Value));
        var neighbors = vectors.Where(v => v.Key != user).Select(v => (sim: Cosine(own, v.Value), ratings: v.Value)).ToArray();
        return tags.Where(p => !own.ContainsKey(p.Key)).Select(p =>
        {
            var content = Cosine(profile, p.Value.ToDictionary(t => t, _ => 1d));
            var collaborative = neighbors.Sum(n => n.sim * n.ratings.GetValueOrDefault(p.Key)) / Math.Max(1, neighbors.Sum(n => n.sim));
            var popularity = neighbors.Sum(n => n.ratings.GetValueOrDefault(p.Key)) / Math.Max(1, neighbors.Length);
            var score = own.Count == 0 ? popularity : contentWeight * content + (1 - contentWeight) * collaborative;
            return new Suggestion(p.Key, score);
        }).OrderByDescending(x => x.Score).ThenBy(x => x.Id).ToList();
    }
}

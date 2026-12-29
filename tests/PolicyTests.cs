using Xunit;
public class PolicyTests
{
    [Theory]
    [InlineData(1, 0, false)]
    [InlineData(1, 1, true)]
    [InlineData(2, 1, false)]
    [InlineData(2, 2, true)]
    [InlineData(3, 2, false)]
    [InlineData(3, 3, true)]
    public void QueueProtectsOnlyReservedCapacity(int user, int available, bool expected)
     => Assert.Equal(expected, Policy.CanIssue(user, [1, 2], available));
    [Theory]
    [InlineData(-2, 0)]
    [InlineData(0, 0)]
    [InlineData(4, 100)]
    public void ChargesStartAfterDueDate(int days, int cents)
    {
        var due = new DateOnly(2028, 2, 28);
        Assert.Equal(cents, Policy.Fee(due, due.AddDays(days)));
    }
    [Fact]
    public void RenewalRequiresCurrentUnrenewedLoanAndNoQueue()
    {
        var today = new DateOnly(2026, 1, 1);
        var loan = new Loan { Due = today };
        Assert.True(Policy.CanRenew(loan, today, false));
        Assert.False(Policy.CanRenew(loan, today, true));
        Assert.False(Policy.CanRenew(loan, today.AddDays(1), false));
        loan.Renewed = true;
        Assert.False(Policy.CanRenew(loan, today, false));
    }
    [Fact]
    public void IsbnChecksum()
    {
        Assert.True(Policy.IsIsbn("9780441172719"));
        Assert.False(Policy.IsIsbn("9780441172710"));
    }
    [Fact]
    public void ColdStartUsesPopularity()
    {
        var result = Recommender.Rank(1, new() { [1] = [1], [2] = [2] }, [new Rating(2, 2, 1)]);
        Assert.Equal(2, result.First().Id);
    }
    [Theory]
    [InlineData(0)]
    [InlineData(0.5)]
    [InlineData(1)]
    public void HeldOutRelevantTitleRanksFirst(double weight)
    {
        var result = Recommender.Rank(1, new() { [1] = [2], [2] = [1], [3] = [2] }, [new Rating(1, 1, 1), new Rating(2, 1, 1), new Rating(2, 3, 1)], weight);
        Assert.DoesNotContain(result, x => x.Id == 1);
        var top = result.Take(1).Select(x => x.Id).ToHashSet();
        int[] relevant = [3];
        var hits = top.Intersect(relevant).Count();
        Assert.Equal(1, hits / (double)top.Count);
        Assert.Equal(1, hits / (double)relevant.Length);
    }
}

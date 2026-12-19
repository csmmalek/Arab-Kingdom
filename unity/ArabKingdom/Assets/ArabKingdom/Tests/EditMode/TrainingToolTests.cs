using NUnit.Framework;
namespace ArabKingdom.Tests
{
    public sealed class TrainingToolTests
    {
        [Test] public void HammerChargesAreLocalAndRejectedTargetsAreFree()
        {
            var b=new MatchBoard(94);Assert.AreEqual(2,b.HammerCharges);
            Assert.False(b.TryUseTool(MatchBoard.Tool.Hammer,-1,0,out _));Assert.AreEqual(2,b.HammerCharges);
            Assert.True(b.TryUseTool(MatchBoard.Tool.Hammer,3,3,out var turn));
            Assert.AreEqual(1,b.HammerCharges);Assert.AreEqual(24,b.Moves);Assert.AreEqual(1,turn.Steps[0].Removed.Count);
            Assert.False(b.TryUseTool(MatchBoard.Tool.Hammer,3,3,out _));Assert.AreEqual(1,b.HammerCharges);
            b.Complete(turn);Assert.False(b.HasActiveTurns);
        }
        [Test] public void TntUsesOneChargeAndCannotBeUsedTwice()
        {
            var b=new MatchBoard(95);Assert.True(b.TryUseTool(MatchBoard.Tool.Tnt,3,3,out var turn));
            Assert.AreEqual(25,turn.Steps[0].Removed.Count);Assert.AreEqual(0,b.TntCharges);Assert.AreEqual(24,b.Moves);
            b.Complete(turn);Assert.False(b.TryUseTool(MatchBoard.Tool.Tnt,0,0,out _));Assert.AreEqual(24,b.Moves);
        }
    }
}

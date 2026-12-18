using System.Reflection;
using NUnit.Framework;
namespace ArabKingdom.Tests
{
    public sealed class SpecialPowerTests
    {
        static MatchBoard Fixture(MatchBoard.Power a,MatchBoard.Power b)
        {
            var board=new MatchBoard(83);
            var cells=(int[,])typeof(MatchBoard).GetField("cells",BindingFlags.NonPublic|BindingFlags.Instance).GetValue(board);
            var powers=(MatchBoard.Power[,])typeof(MatchBoard).GetField("powers",BindingFlags.NonPublic|BindingFlags.Instance).GetValue(board);
            for(int y=0;y<8;y++)for(int x=0;x<8;x++)cells[x,y]=(x+2*y)%5;
            powers[2,3]=a;powers[3,3]=b;return board;
        }
        [Test] public void DoubleColorBallClearsAllCellsOnce()
        {
            var b=Fixture(MatchBoard.Power.ColorBall,MatchBoard.Power.ColorBall);
            Assert.True(b.TrySwap(2,3,3,3,out var turn));
            Assert.AreEqual(64,turn.Steps[0].Removed.Count);Assert.AreEqual(2,turn.Steps[0].Activated.Count);
            Assert.AreEqual(23,b.Moves);
        }
        [Test] public void BombAndRocketClearThreeRowsAndColumns()
        {
            var b=Fixture(MatchBoard.Power.Bomb,MatchBoard.Power.RowRocket);
            Assert.True(b.TrySwap(2,3,3,3,out var turn));Assert.AreEqual(39,turn.Steps[0].Removed.Count);
        }
        [Test] public void PropellerDeliversBombToItsSelectedTarget()
        {
            var b=Fixture(MatchBoard.Power.Propeller,MatchBoard.Power.Bomb);
            Assert.True(b.TrySwap(2,3,3,3,out var turn));
            var flight=turn.Steps[0].Effects.Find(e=>e.Power==MatchBoard.Power.Propeller);
            Assert.NotNull(flight);Assert.GreaterOrEqual(flight.Target,0);
            Assert.True(turn.Steps[0].Effects.Exists(e=>e.Power==MatchBoard.Power.Bomb&&e.Cell==flight.Target));
        }
    }
}

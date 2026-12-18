using System.Reflection;
using NUnit.Framework;
namespace ArabKingdom.Tests
{
    public sealed class RocketTests
    {
        static int[,] Cells(MatchBoard b) => (int[,])typeof(MatchBoard).GetField("cells",BindingFlags.NonPublic|BindingFlags.Instance).GetValue(b);
        static MatchBoard.Power[,] Powers(MatchBoard b) => (MatchBoard.Power[,])typeof(MatchBoard).GetField("powers",BindingFlags.NonPublic|BindingFlags.Instance).GetValue(b);
        static void Fill(int[,] cells){for(int y=0;y<8;y++)for(int x=0;x<8;x++)cells[x,y]=(x+2*y)%5;}
        [Test] public void FourMatchRewardsSurviveTheirCreationWave()
        {
            var b=new MatchBoard(77);var cells=Cells(b);Fill(cells);
            cells[0,3]=0;cells[1,3]=0;cells[2,3]=1;cells[3,3]=0;cells[4,3]=2;cells[2,4]=0;
            Assert.True(b.TrySwap(2,4,2,3,out var turn));var step=turn.Steps[0];
            Assert.Contains(26,step.Created);Assert.False(step.Removed.Contains(26));Assert.False(step.Activated.Contains(26));
            Assert.True(step.Falls.Exists(f=>f.X==2&&f.FromY==3&&f.Power==MatchBoard.Power.RowRocket));
        }
        [Test] public void TapChainsPerpendicularRocketsAndHitsIntersectionOnce()
        {
            var ice=new int[8,8];for(int y=0;y<8;y++)for(int x=0;x<8;x++)ice[x,y]=2;
            var b=new MatchBoard(88,24,int.MaxValue,-1,ice);Fill(Cells(b));
            Powers(b)[2,3]=MatchBoard.Power.RowRocket;Powers(b)[5,3]=MatchBoard.Power.ColumnRocket;
            Assert.True(b.TrySwap(2,3,2,3,out var turn));var step=turn.Steps[0];
            Assert.AreEqual(2,step.Activated.Count);Assert.AreEqual(15,step.Removed.Count);
            Assert.AreEqual(1,step.IceBefore[5,3]-step.IceAfter[5,3]);Assert.AreEqual(23,b.Moves);
            b.Complete(turn);Assert.False(b.HasActiveTurns);
        }
        [Test] public void OrdinaryTapsDoNotSpendMoves()
        {
            var b=new MatchBoard(1);Assert.False(b.TrySwap(0,0,0,0,out _));Assert.AreEqual(24,b.Moves);
        }
    }
}

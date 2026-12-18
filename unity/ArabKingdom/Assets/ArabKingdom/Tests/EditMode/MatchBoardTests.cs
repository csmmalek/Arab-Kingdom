using NUnit.Framework;
namespace ArabKingdom.Tests
{
 public class MatchBoardTests
 {
  [Test] public void InitialBoardsHaveNoMatches(){for(int seed=0;seed<100;seed++){var b=new MatchBoard(seed);for(int y=0;y<8;y++)for(int x=0;x<8;x++){Assert.That(b[x,y],Is.InRange(0,4));if(x>1)Assert.False(b[x,y]==b[x-1,y]&&b[x,y]==b[x-2,y]);if(y>1)Assert.False(b[x,y]==b[x,y-1]&&b[x,y]==b[x,y-2]);}}}
  [Test] public void InvalidInputNeverSpendsMoves(){var b=new MatchBoard(12);Assert.False(b.TrySwap(-1,0,0,0,out _));Assert.False(b.TrySwap(0,0,3,0,out _));Assert.AreEqual(24,b.Moves);}
  [Test] public void AcceptedTurnsReserveOnlyTheirColumnsAndReleaseIdempotently(){for(int seed=0;seed<20;seed++){var b=new MatchBoard(seed);bool accepted=false;for(int y=0;y<8&&!accepted;y++)for(int x=0;x<7&&!accepted;x++)if(b.TrySwap(x,y,x+1,y,out var turn)){accepted=true;Assert.GreaterOrEqual(turn.Cleared,3);Assert.AreEqual(23,b.Moves);foreach(int c in turn.Columns){Assert.True(b.Locked(c));Assert.False(b.TrySwap(c,0,c,1,out _));}b.Complete(turn);b.Complete(turn);for(int c=0;c<8;c++)Assert.False(b.Locked(c));}Assert.True(accepted);}}
 }
}

using NUnit.Framework;
namespace ArabKingdom.Tests
{
 public class MatchBoardTests
 {
  [Test] public void InitialBoardsHaveNoMatches(){for(int seed=0;seed<100;seed++){var b=new MatchBoard(seed);for(int y=0;y<8;y++)for(int x=0;x<8;x++){Assert.That(b[x,y],Is.InRange(0,4));if(x>1)Assert.False(b[x,y]==b[x-1,y]&&b[x,y]==b[x-2,y]);if(y>1)Assert.False(b[x,y]==b[x,y-1]&&b[x,y]==b[x,y-2]);}}}
  [Test] public void InvalidInputNeverSpendsMoves(){var b=new MatchBoard(12);Assert.False(b.TrySwap(-1,0,0,0,out _));Assert.False(b.TrySwap(0,0,3,0,out _));Assert.AreEqual(24,b.Moves);}
  [Test] public void AcceptedTurnsReserveOnlyTheirColumnsAndReleaseIdempotently(){for(int seed=0;seed<20;seed++){var b=new MatchBoard(seed);bool accepted=false;for(int y=0;y<8&&!accepted;y++)for(int x=0;x<7&&!accepted;x++)if(b.TrySwap(x,y,x+1,y,out var turn)){accepted=true;Assert.GreaterOrEqual(turn.Cleared,3);Assert.AreEqual(23,b.Moves);foreach(int c in turn.Columns){Assert.True(b.Locked(c));Assert.False(b.TrySwap(c,0,c,1,out _));}b.Complete(turn);b.Complete(turn);for(int c=0;c<8;c++)Assert.False(b.Locked(c));}Assert.True(accepted);}}
  [Test] public void AnimationTracksReconstructEveryCascadeWithoutInventingSurvivors()
  {
   for(int seed=0;seed<40;seed++)
   {
    var board=new MatchBoard(seed);bool done=false;
    for(int y=0;y<8&&!done;y++)for(int x=0;x<7&&!done;x++)
    {
     if(!board.TrySwap(x,y,x+1,y,out var turn))continue;
     done=true;Assert.AreEqual(turn.Cascades,turn.Steps.Count);int total=0;
     foreach(var step in turn.Steps)
     {
      total+=step.Removed.Count;var destinations=new System.Collections.Generic.HashSet<int>();
      foreach(var fall in step.Falls)
      {
       Assert.True(destinations.Add(fall.ToY*8+fall.X),"Every destination has exactly one track");
       Assert.AreEqual(step.After[fall.X,fall.ToY],fall.Kind);
       Assert.GreaterOrEqual(fall.FromY,fall.ToY);
       if(fall.FromY<8){Assert.AreEqual(step.Before[fall.X,fall.FromY],fall.Kind);Assert.False(step.Removed.Contains(fall.FromY*8+fall.X));}
      }
      foreach(int p in step.Removed)Assert.True(destinations.Contains(p),"Removed cells get refilled");
     }
     Assert.AreEqual(turn.Cleared,total);board.Complete(turn);
    }
    Assert.True(done);
   }
  }
  [Test] public void ParallelTurnsNeverShareReservedColumns()
  {
   bool witnessed=false;
   for(int seed=0;seed<200&&!witnessed;seed++)
   {
    var b=new MatchBoard(seed);MatchBoard.Turn first=null;
    for(int y=0;y<8&&first==null;y++)for(int x=0;x<7&&first==null;x++)if(b.TrySwap(x,y,x+1,y,out var turn))first=turn;
    if(first==null)continue;
    for(int y=0;y<8&&!witnessed;y++)for(int x=0;x<7&&!witnessed;x++)if(b.TrySwap(x,y,x+1,y,out var second))
    {
     witnessed=true;foreach(int c in second.Columns)Assert.False(first.Columns.Contains(c));
     b.Complete(first);foreach(int c in second.Columns)Assert.True(b.Locked(c));b.Complete(second);
    }
   }
   Assert.True(witnessed,"At least one seeded board permits two disjoint in-flight turns");
  }

 }
}

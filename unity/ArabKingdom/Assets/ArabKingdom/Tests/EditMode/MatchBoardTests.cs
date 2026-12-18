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

  [Test] public void InitialBoardsAlwaysOfferAMoveAndHintsDoNotMutateThem()
  {
   for(int seed=0;seed<100;seed++)
   {
    var b=new MatchBoard(seed);var values=new int[64];
    for(int y=0;y<8;y++)for(int x=0;x<8;x++)values[y*8+x]=b[x,y];
    Assert.True(b.HasLegalMove());Assert.False(b.ReshuffleIfStuck());
    for(int y=0;y<8;y++)for(int x=0;x<8;x++)Assert.AreEqual(values[y*8+x],b[x,y]);
    Assert.AreEqual(24,b.Moves);Assert.AreEqual(0,b.Collected);
   }
  }
  [Test] public void WinWaitsForAnimationAndRejectsAdditionalInput()
  {
   var b=new MatchBoard(9,24,1);MatchBoard.Turn turn=null;
   for(int y=0;y<8&&turn==null;y++)for(int x=0;x<7&&turn==null;x++)if(b.TrySwap(x,y,x+1,y,out var t))turn=t;
   Assert.NotNull(turn);Assert.AreEqual(MatchBoard.RoundState.Resolving,b.State);
   Assert.False(b.AcceptingInput);Assert.False(b.ReshuffleIfStuck());
   b.Complete(turn);Assert.AreEqual(MatchBoard.RoundState.Won,b.State);
   Assert.False(b.TrySwap(0,0,1,0,out _));
  }
  [Test] public void LossWaitsForAnimationAndInvalidMovesAreFree()
  {
   var b=new MatchBoard(11,1,int.MaxValue);MatchBoard.Turn turn=null;
   for(int y=0;y<8&&turn==null;y++)for(int x=0;x<7&&turn==null;x++)if(b.TrySwap(x,y,x+1,y,out var t))turn=t;
   Assert.NotNull(turn);Assert.AreEqual(0,b.Moves);Assert.AreEqual(MatchBoard.RoundState.Resolving,b.State);
   b.Complete(turn);Assert.AreEqual(MatchBoard.RoundState.Lost,b.State);
  }
  [Test] public void CampaignDefinitionsAreBoundedDeterministicAndIndependent()
  {
   Assert.Throws<System.ArgumentOutOfRangeException>(()=>LevelCatalog.Get(0));
   Assert.Throws<System.ArgumentOutOfRangeException>(()=>LevelCatalog.Get(13));
   for(int n=1;n<=LevelCatalog.Count;n++)
   {
    var a=LevelCatalog.Get(n);var b=LevelCatalog.Get(n);Assert.AreEqual(a.Seed,b.Seed);
    Assert.Greater(a.Moves,0);Assert.Greater(a.Target,0);
    var board=new MatchBoard(a.Seed,a.Moves,a.Target);Assert.True(board.HasLegalMove());
    Assert.AreEqual(MatchBoard.RoundState.Playing,board.State);
   }
  }

  [Test] public void IceIsStationaryAndTakesOneDamagePerMatchedCell()
  {
   var layout=new int[8,8];for(int y=0;y<8;y++)for(int x=0;x<8;x++)layout[x,y]=2;
   var b=new MatchBoard(9,24,1,0,layout);layout[0,0]=0;Assert.AreEqual(2,b.IceAt(0,0));
   MatchBoard.Turn turn=null;
   for(int y=0;y<8&&turn==null;y++)for(int x=0;x<7&&turn==null;x++)if(b.TrySwap(x,y,x+1,y,out var t))turn=t;
   Assert.NotNull(turn);int goal=0;
   foreach(var step in turn.Steps)
   {
    foreach(int p in step.Removed)if(step.Before[p%8,p/8]==0)goal++;
    for(int y=0;y<8;y++)for(int x=0;x<8;x++)
     Assert.AreEqual(step.Removed.Contains(y*8+x)&&step.IceBefore[x,y]>0?1:0,step.IceBefore[x,y]-step.IceAfter[x,y]);
   }
   Assert.AreEqual(goal,b.GoalCollected);Assert.Greater(b.IceRemaining,0);
   b.Complete(turn);Assert.AreNotEqual(MatchBoard.RoundState.Won,b.State);
  }
  [Test] public void InvalidLayoutsAndColorGoalsAreRejected()
  {
   Assert.Throws<System.ArgumentOutOfRangeException>(()=>new MatchBoard(1,24,10,5));
   Assert.Throws<System.ArgumentException>(()=>new MatchBoard(1,24,10,-1,new int[2,2]));
   var ice=new int[8,8];ice[0,0]=3;
   Assert.Throws<System.ArgumentException>(()=>new MatchBoard(1,24,10,-1,ice));
  }

 }
}

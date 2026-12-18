using System;
using System.Collections.Generic;
using System.Reflection;
using ArabKingdom;

static class Program
{
    static int checks;
    static readonly FieldInfo RandomState=typeof(MatchBoard).GetField("randomState",BindingFlags.NonPublic|BindingFlags.Instance);
    static bool Attempt(MatchBoard b,int ax,int ay,int bx,int by,out MatchBoard.Turn turn)
    {
        uint before=(uint)RandomState.GetValue(b);
        bool accepted=b.TrySwap(ax,ay,bx,by,out turn);
        if(!accepted)Check((uint)RandomState.GetValue(b)==before,"Rejected turn changed future refill RNG");
        return accepted;
    }
    static void Check(bool condition,string message) {checks++;if(!condition)throw new Exception(message+" after assertion "+checks);}
    static int[,] Snapshot(MatchBoard b){var a=new int[8,8];for(int y=0;y<8;y++)for(int x=0;x<8;x++)a[x,y]=b[x,y];return a;}
    static void Same(MatchBoard b,int[,] a){for(int y=0;y<8;y++)for(int x=0;x<8;x++)Check(b[x,y]==a[x,y],"Rejected move/probe changed cells");}
    static MatchBoard.Turn Move(MatchBoard b)
    {
        for(int y=0;y<8;y++)for(int x=0;x<8;x++)
        {
            if(x<7 && Attempt(b,x,y,x+1,y,out var h))return h;
            if(y<7 && Attempt(b,x,y,x,y+1,out var v))return v;
        }
        return null;
    }
    static void Stable(MatchBoard b)
    {
        for(int y=0;y<8;y++)for(int x=0;x<8;x++)
        {
            Check(b[x,y]>=0 && b[x,y]<5,"Piece kind outside range");
            if(x>1)Check(!(b[x,y]==b[x-1,y]&&b[x,y]==b[x-2,y]),"Unresolved horizontal match");
            if(y>1)Check(!(b[x,y]==b[x,y-1]&&b[x,y]==b[x,y-2]),"Unresolved vertical match");
        }
    }
    static void Tracks(MatchBoard.Turn t)
    {
        int cleared=0;
        Check(t.Cascades==t.Steps.Count,"Cascade count mismatch");
        foreach(var step in t.Steps)
        {
            cleared+=step.Removed.Count;var dest=new HashSet<int>();var removed=new HashSet<int>(step.Removed);
            foreach(var fall in step.Falls)
            {
                Check(dest.Add(fall.ToY*8+fall.X),"Duplicate fall destination");
                Check(fall.FromY>=fall.ToY,"Piece falls upwards");
                Check(step.After[fall.X,fall.ToY]==fall.Kind,"Track loses piece kind");
                if(fall.FromY<8){Check(!removed.Contains(fall.FromY*8+fall.X),"Removed piece survives");Check(step.Before[fall.X,fall.FromY]==fall.Kind,"Survivor kind changed");}
            }
            foreach(int p in step.Removed)Check(dest.Contains(p),"Removed destination not filled");
            for(int y=0;y<8;y++)for(int x=0;x<8;x++)
            {
                int damage=step.IceBefore[x,y]-step.IceAfter[x,y];
                Check(damage==(removed.Contains(y*8+x)&&step.IceBefore[x,y]>0?1:0),"Ice must take one hit only per matched cell/cascade");
            }
        }
        Check(cleared==t.Cleared,"Clear accounting mismatch");
    }
    static void Run(string name,Action body){try{body();Console.WriteLine("::notice::PASS "+name);}catch(Exception error){throw new Exception(name,error);}}
    static void Main()
    {
        try { Execute(); }
        catch(Exception error)
        {
            Console.WriteLine("::error::"+error.ToString().Replace("%","%25").Replace("\r","%0D").Replace("\n","%0A"));
            Environment.ExitCode=1;
        }
    }
    static void Execute()
    {
        Run("100 seeded initial boards are stable and playable",()=>{
            for(int seed=0;seed<100;seed++){var b=new MatchBoard(seed);Stable(b);var a=Snapshot(b);Check(b.HasLegalMove(),"Initial board is dead");Same(b,a);Check(!b.TrySwap(-1,0,0,0,out _),"Out of range accepted");Check(b.Moves==24,"Invalid move charged");}
        });
        Run("single-turn and parallel animation tracks preserve simulation",()=>{
            bool parallel=false;
            for(int seed=0;seed<150;seed++)
            {
                var b=new MatchBoard(seed);var a=Move(b);Check(a!=null,"No playable move");Tracks(a);
                int spent=b.Moves;var snapshot=Snapshot(b);
                foreach(int x in a.ReservedColumns)Check(!b.TrySwap(x,0,x,1,out _),"Reserved column accepted input");
                Same(b,snapshot);Check(b.Moves==spent,"Rejected lock input charged");
                var second=Move(b);
                if(second!=null)
                {
                    parallel=true;Tracks(second);
                    foreach(int c in second.ReservedColumns)Check(!a.ReservedColumns.Contains(c),"Reservations overlap");
                    b.Complete(a);foreach(int c in second.ReservedColumns)Check(b.Locked(c),"Completing first unlocked second");b.Complete(second);
                }
                else b.Complete(a);
                b.Complete(a);Check(!b.HasActiveTurns,"Lock leak");Stable(b);
            }
            Check(parallel,"No disjoint concurrent turns observed");
        });
        Run("goal accounting, ice damage, and bounded campaign rounds",()=>{
            for(int n=1;n<=LevelCatalog.Count;n++)
            {
                var level=LevelCatalog.Get(n);var b=level.CreateBoard();int totalGoal=0;
                while(b.AcceptingInput)
                {
                    var t=Move(b);if(t==null){Check(b.ReshuffleIfStuck(),"Idle dead board not repaired");continue;}
                    Tracks(t);int credit=0;
                    foreach(var step in t.Steps)foreach(int p in step.Removed)if(b.TargetKind<0||step.Before[p%8,p/8]==b.TargetKind)credit++;
                    Check(credit==t.GoalCredit,"Wrong color credited");totalGoal+=credit;Check(b.GoalCollected==totalGoal,"Goal total mismatch");
                    Check(b.State==MatchBoard.RoundState.Resolving,"Ended while animating");b.Complete(t);Stable(b);
                }
                Check(b.State==MatchBoard.RoundState.Won||b.State==MatchBoard.RoundState.Lost,"Round did not terminate");
                Check(b.State!=MatchBoard.RoundState.Won||b.IceRemaining==0,"Won with ice left");
                Check(!b.TrySwap(0,0,1,0,out _),"Finished round accepted move");
            }
        });
        Run("dead-board regeneration preserves counters and fixed ice coordinates",()=>{
            var ice=new int[8,8];ice[3,3]=2;var b=new MatchBoard(5,24,100,-1,ice);ice[3,3]=0;
            Check(b.IceAt(3,3)==2,"Layout alias escaped");
            var cells=(int[,])typeof(MatchBoard).GetField("cells",BindingFlags.NonPublic|BindingFlags.Instance).GetValue(b);
            for(int y=0;y<8;y++)for(int x=0;x<8;x++)cells[x,y]=(x+y)%5;
            Check(!b.HasLegalMove(),"Dead fixture unexpectedly playable");Check(b.ReshuffleIfStuck(),"Did not replace dead board");
            Stable(b);Check(b.HasLegalMove(),"Replacement board is dead");Check(b.IceAt(3,3)==2,"Shuffle moved ice");Check(b.Moves==24&&b.GoalCollected==0,"Shuffle charged progress");
        });
        Run("one-goal win and one-move loss wait for completion",()=>{
            var win=new MatchBoard(9,24,1);var t=Move(win);Check(t!=null,"Missing winning move");Check(!win.AcceptingInput,"Goal reached but input accepted");Check(win.State==MatchBoard.RoundState.Resolving,"Early win");win.Complete(t);Check(win.State==MatchBoard.RoundState.Won,"Win missing");
            var lose=new MatchBoard(11,1,int.MaxValue);t=Move(lose);Check(t!=null,"Missing last move");Check(lose.State==MatchBoard.RoundState.Resolving,"Early loss");lose.Complete(t);Check(lose.State==MatchBoard.RoundState.Lost,"Loss missing");
        });
        Console.WriteLine("::notice::PASS "+checks+" assertions. Pure C# only; not Unity UI, Android, live accounts or human acceptance.");
    }
}

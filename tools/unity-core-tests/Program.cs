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
    static int[,] Cells(MatchBoard b) => (int[,])typeof(MatchBoard).GetField("cells",BindingFlags.NonPublic|BindingFlags.Instance).GetValue(b);
    static MatchBoard.Power[,] Powers(MatchBoard b) => (MatchBoard.Power[,])typeof(MatchBoard).GetField("powers",BindingFlags.NonPublic|BindingFlags.Instance).GetValue(b);
    static void FillFixture(int[,] cells){for(int y=0;y<8;y++)for(int x=0;x<8;x++)cells[x,y]=(x+2*y)%5;}
    static void Reward(MatchBoard.Turn turn,int anchor,MatchBoard.Power power)
    {
        var first=turn.Steps[0];Check(first.Created.Contains(anchor),"Reward anchor missing: "+power);
        Check(!first.Removed.Contains(anchor)&&!first.Activated.Contains(anchor),"Reward consumed in creation wave");
        Check(first.Falls.Exists(f=>f.X==anchor%8&&f.FromY==anchor/8&&f.Power==power),"Wrong reward identity: "+power);
    }
    static void Stable(MatchBoard b)
    {
        for(int y=0;y<8;y++)for(int x=0;x<8;x++)
        {
            Check(b[x,y]>=0 && b[x,y]<5,"Piece kind outside range");
            if(x>1)Check(!(b[x,y]==b[x-1,y]&&b[x,y]==b[x-2,y]),"Unresolved horizontal match");
            if(y>1)Check(!(b[x,y]==b[x,y-1]&&b[x,y]==b[x,y-2]),"Unresolved vertical match");
            if(x>0&&y>0)Check(!(b[x,y]==b[x-1,y]&&b[x,y]==b[x,y-1]&&b[x,y]==b[x-1,y-1]),"Unresolved square match");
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
                Check(step.PowersAfter[fall.X,fall.ToY]==fall.Power,"Track loses booster kind");
                if(fall.FromY<8 && !step.Created.Contains(fall.FromY*8+fall.X))Check(step.PowersBefore[fall.X,fall.FromY]==fall.Power,"Existing booster transformed during fall");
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
    static void Run(string name,Action body){try{body();Console.WriteLine("PASS "+name);}catch(Exception error){throw new Exception(name,error);}}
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
        Run("four-match creates a protected rocket and carries it through gravity",()=>{
            var b=new MatchBoard(77);var cells=Cells(b);FillFixture(cells);
            cells[0,3]=0;cells[1,3]=0;cells[2,3]=1;cells[3,3]=0;cells[4,3]=2;cells[2,4]=0;
            Check(b.TrySwap(2,4,2,3,out var turn),"Four-match rejected");
            var first=turn.Steps[0];int anchor=3*8+2;
            Check(first.Created.Contains(anchor),"Rocket not created at swap destination");
            Check(!first.Removed.Contains(anchor),"New rocket cleared by its own match");
            Check(!first.Activated.Contains(anchor),"New rocket activated immediately");
            bool carried=false;foreach(var fall in first.Falls)if(fall.X==2 && fall.FromY==3){Check(fall.Power==MatchBoard.Power.RowRocket,"Four horizontal must create row rocket");carried=true;}
            Check(carried,"Reward missing fall track");Tracks(turn);b.Complete(turn);Stable(b);
        });
        Run("vertical four-match yields a column rocket and adjacent rockets swap before activation",()=>{
            var b=new MatchBoard(77);var fixture=new int[8,8];FillFixture(fixture);
            fixture[0,3]=0;fixture[1,3]=0;fixture[2,3]=1;fixture[3,3]=0;fixture[4,3]=2;fixture[2,4]=0;
            for(int y=0;y<8;y++)for(int x=0;x<8;x++)Cells(b)[x,y]=fixture[y,x];
            Check(b.TrySwap(4,2,3,2,out var turn),"Vertical four-match rejected");
            var step=turn.Steps[0];Check(step.Created.Contains(19),"Column rocket reward missing");
            bool found=false;foreach(var f in step.Falls)if(f.X==3&&f.FromY==2){found=true;Check(f.Power==MatchBoard.Power.ColumnRocket,"Vertical reward has wrong orientation");}
            Check(found,"Column rocket not carried");Tracks(turn);b.Complete(turn);Stable(b);
            b=new MatchBoard(91);FillFixture(Cells(b));Powers(b)[2,3]=MatchBoard.Power.RowRocket;Powers(b)[3,3]=MatchBoard.Power.ColumnRocket;
            Check(b.TrySwap(2,3,3,3,out turn),"Two-rocket swap rejected");step=turn.Steps[0];
            Check(step.PowersBefore[2,3]==MatchBoard.Power.ColumnRocket&&step.PowersBefore[3,3]==MatchBoard.Power.RowRocket,"Swap did not move booster identities");
            Check(step.Removed.Count==15&&step.Activated.Count==2,"Swapped rockets did not chain as row and column");
            Tracks(turn);b.Complete(turn);Stable(b);
        });
        Run("tap rockets chain without double-counting ice at the intersection",()=>{
            var ice=new int[8,8];for(int y=0;y<8;y++)for(int x=0;x<8;x++)ice[x,y]=2;
            var b=new MatchBoard(88,24,int.MaxValue,-1,ice);FillFixture(Cells(b));var powers=Powers(b);
            powers[2,3]=MatchBoard.Power.RowRocket;powers[5,3]=MatchBoard.Power.ColumnRocket;
            Check(b.TrySwap(2,3,2,3,out var turn),"Rocket tap rejected");var first=turn.Steps[0];
            Check(first.Activated.Count==2,"Chain must activate each existing rocket once");
            Check(first.Removed.Count==15,"Row plus column must remove 15 distinct cells");
            Check(first.IceBefore[5,3]-first.IceAfter[5,3]==1,"Intersection took duplicate damage");
            Check(b.Moves==23,"Rocket tap must spend one move");Tracks(turn);b.Complete(turn);Stable(b);
            Check(!b.TrySwap(-1,-1,-1,-1,out _),"Out-of-range tap accepted");
        });
        Run("rocket conflict restores powers, ice, counters and refill RNG",()=>{
            bool exercised=false;
            for(int seed=0;seed<100&&!exercised;seed++)
            {
                var b=new MatchBoard(seed);var first=Move(b);if(first==null)continue;
                int free=-1;for(int x=0;x<8;x++)if(!b.Locked(x)){free=x;break;}
                if(free<0){b.Complete(first);continue;}
                Powers(b)[free,0]=MatchBoard.Power.RowRocket;
                var a=Snapshot(b);var p=(MatchBoard.Power[,])Powers(b).Clone();uint rng=(uint)RandomState.GetValue(b);int moves=b.Moves,goal=b.GoalCollected;
                Check(!b.TrySwap(free,0,free,0,out _),"Cross-reservation rocket should reject");
                Same(b,a);Check((uint)RandomState.GetValue(b)==rng,"Rejected rocket changed RNG");
                Check(b.Moves==moves&&b.GoalCollected==goal,"Rejected rocket changed counters");
                for(int y=0;y<8;y++)for(int x=0;x<8;x++)Check(b.PowerAt(x,y)==p[x,y],"Rejected rocket changed booster state");
                exercised=true;b.Complete(first);
            }
            Check(exercised,"Conflict fixture not exercised");
        });
        Run("five-line, T/L and square create protected light, bomb and propeller rewards",()=>{
            var b=new MatchBoard(77);var c=Cells(b);FillFixture(c);
            for(int x=0;x<5;x++)c[x,3]=0;c[5,3]=1;c[2,3]=1;c[2,4]=0;
            Check(b.TrySwap(2,4,2,3,out var turn),"Five-match rejected");Reward(turn,26,MatchBoard.Power.ColorBall);Tracks(turn);b.Complete(turn);Stable(b);
            b=new MatchBoard(78);c=Cells(b);FillFixture(c);
            c[2,3]=0;c[3,3]=1;c[4,3]=0;c[3,4]=0;c[3,5]=0;c[3,2]=0;
            Check(b.TrySwap(3,2,3,3,out turn),"T/L rejected");Reward(turn,27,MatchBoard.Power.Bomb);Tracks(turn);b.Complete(turn);Stable(b);
            b=new MatchBoard(79);c=Cells(b);FillFixture(c);
            c[2,3]=0;c[3,3]=0;c[2,4]=0;c[3,4]=1;c[4,4]=0;
            Check(b.TrySwap(4,4,3,4,out turn),"Square rejected");Reward(turn,35,MatchBoard.Power.Propeller);Tracks(turn);b.Complete(turn);Stable(b);
        });
        Run("bomb area, targeted propeller and selected-color light activation",()=>{
            var b=new MatchBoard(80);FillFixture(Cells(b));Powers(b)[3,3]=MatchBoard.Power.Bomb;
            Check(b.TrySwap(3,3,3,3,out var turn),"Bomb tap rejected");Check(turn.Steps[0].Removed.Count==25,"Bomb radius must be 2");Tracks(turn);b.Complete(turn);Stable(b);
            var ice=new int[8,8];ice[7,7]=2;b=new MatchBoard(81,24,int.MaxValue,-1,ice);FillFixture(Cells(b));Powers(b)[3,3]=MatchBoard.Power.Propeller;
            Check(b.TrySwap(3,3,3,3,out turn),"Propeller tap rejected");
            var flight=turn.Steps[0].Effects.Find(e=>e.Power==MatchBoard.Power.Propeller);
            Check(flight!=null&&flight.Target==63,"Propeller must prefer ice objective");Check(turn.Steps[0].IceAfter[7,7]==1,"Propeller target did not take one ice damage");Tracks(turn);b.Complete(turn);Stable(b);
            b=new MatchBoard(82);FillFixture(Cells(b));Powers(b)[2,3]=MatchBoard.Power.ColorBall;
            Check(b.TrySwap(2,3,3,3,out turn),"Light swap rejected");var first=turn.Steps[0];
            Check(first.Effects.Exists(e=>e.Power==MatchBoard.Power.ColorBall&&e.Color==4),"Light must select ordinary partner color");
            for(int y=0;y<8;y++)for(int x=0;x<8;x++)if(first.Before[x,y]==4)Check(first.Removed.Contains(y*8+x),"Light missed selected color");Tracks(turn);b.Complete(turn);Stable(b);
        });
        Run("combination matrix terminates without duplicate damage or identity loss",()=>{
            var all=new[]{MatchBoard.Power.RowRocket,MatchBoard.Power.ColumnRocket,MatchBoard.Power.Bomb,MatchBoard.Power.ColorBall,MatchBoard.Power.Propeller};
            foreach(var left in all)foreach(var right in all)
            {
                var ice=new int[8,8];for(int y=0;y<8;y++)for(int x=0;x<8;x++)ice[x,y]=2;
                var b=new MatchBoard(83,24,int.MaxValue,-1,ice);FillFixture(Cells(b));Powers(b)[2,3]=left;Powers(b)[3,3]=right;
                Check(b.TrySwap(2,3,3,3,out var turn),"Booster pair rejected: "+left+" + "+right);
                var first=turn.Steps[0];Check(first.Activated.Count==2,"Pair must consume each original booster once");
                Check(first.Removed.Count==new HashSet<int>(first.Removed).Count,"Duplicate removal in combination");
                if(left==MatchBoard.Power.ColorBall&&right==MatchBoard.Power.ColorBall)Check(first.Removed.Count==64,"Double light must clear board");
                if(left==MatchBoard.Power.Bomb&&right==MatchBoard.Power.Bomb)Check(first.Removed.Count==49,"Double bomb must cover radius 3");
                bool leftRocket=left==MatchBoard.Power.RowRocket||left==MatchBoard.Power.ColumnRocket;
                bool rightRocket=right==MatchBoard.Power.RowRocket||right==MatchBoard.Power.ColumnRocket;
                if(leftRocket&&rightRocket)Check(first.Removed.Count==15,"Two rockets must clear a row-column cross");
                if((leftRocket&&right==MatchBoard.Power.Bomb)||(rightRocket&&left==MatchBoard.Power.Bomb))Check(first.Removed.Count==39,"Bomb + rocket must cover three rows and columns");
                if((left==MatchBoard.Power.Propeller&&rightRocket)||(right==MatchBoard.Power.Propeller&&leftRocket)||
                   (left==MatchBoard.Power.Propeller&&right==MatchBoard.Power.Bomb)||(right==MatchBoard.Power.Propeller&&left==MatchBoard.Power.Bomb))
                {
                    var flight=first.Effects.Find(e=>e.Power==MatchBoard.Power.Propeller);
                    Check(flight!=null&&flight.Target>=0,"Combined propeller lacks destination");
                    Check(first.Effects.Exists(e=>e.Cell==flight.Target&&e.Power==flight.Payload),"Propeller payload did not reach target");
                }
                if(left==MatchBoard.Power.Propeller&&right==MatchBoard.Power.Propeller)
                {
                    var destinations=new HashSet<int>();foreach(var e in first.Effects)if(e.Power==MatchBoard.Power.Propeller&&e.Target>=0)Check(destinations.Add(e.Target),"Three propellers targeted same cell");
                    Check(destinations.Count==3,"Double propeller must dispatch three targets");
                }
                Tracks(turn);b.Complete(turn);Check(!b.HasActiveTurns,"Pair leaked reservations");Stable(b);
            }
        });
        Run("safe-area layout fits phones, cutouts and landscape without changing board coordinates",()=>{
            var devices=new[]{new float[]{320,568,0,20,320,528},new float[]{360,640,0,24,360,592},new float[]{390,844,0,34,390,763},new float[]{430,932,0,34,430,839},new float[]{2400,1080,90,25,2220,1030}};
            foreach(var d in devices)
            {
                var layout=ViewportLayout.Fit(d[0],d[1],d[2],d[3],d[4],d[5]);
                Check(layout.Left>=0&&layout.Bottom>=0&&layout.Right<=1&&layout.Top<=1,"Safe anchors outside screen");
                float pixelsPerUnit=d[0]/430f;
                Check(430*layout.ContentScale*pixelsPerUnit<=d[4]+.01f,"Content wider than safe area");
                Check(800*layout.ContentScale*pixelsPerUnit<=d[5]+.01f,"Content taller than safe area");
                Check(layout.ContentScale>0,"Content collapsed");
            }
            var fallback=ViewportLayout.Fit(430,932,0,0,0,0);Check(fallback.Left==0&&fallback.Bottom==0&&fallback.Right==1&&fallback.Top==1,"Empty safe area did not fall back");
            var clipped=ViewportLayout.Fit(430,932,-10,-10,500,1000);Check(clipped.Left==0&&clipped.Right==1&&clipped.Bottom==0&&clipped.Top==1,"Safe area not clamped");
            bool threw=false;try{ViewportLayout.Fit(0,100,0,0,0,0);}catch(ArgumentOutOfRangeException){threw=true;}Check(threw,"Invalid screen accepted");
        });
        Run("user-provided gem and booster mappings preserve all simulation IDs",()=>{
            var names=new[]{"GOLD","BLUE","GREEN","RED","PURPLE"};
            for(int k=0;k<5;k++){Check(VisualCatalog.GemLabel(k)==names[k],"Wrong goal color label");Check(VisualCatalog.GemAsset(k).StartsWith("RoyalArt/"),"Wrong gem resource");}
            Check(VisualCatalog.PowerAsset(MatchBoard.Power.None)==null,"Normal piece became booster");
            foreach(MatchBoard.Power p in Enum.GetValues(typeof(MatchBoard.Power)))if(p!=MatchBoard.Power.None)Check(VisualCatalog.PowerAsset(p).StartsWith("RoyalArt/"),"Power image missing");
            Check(VisualCatalog.PowerAsset(MatchBoard.Power.RowRocket)!=VisualCatalog.PowerAsset(MatchBoard.Power.ColumnRocket),"Rocket orientations share same unrotated asset");
        });
        Run("training hammer and TNT consume only local tool charges after accepted resolution",()=>{
            var ice=new int[8,8];ice[3,3]=2;var b=new MatchBoard(94,24,int.MaxValue,-1,ice);FillFixture(Cells(b));
            Check(b.TryUseTool(MatchBoard.Tool.Hammer,3,3,out var turn),"Hammer rejected");
            Check(turn.UsedTool==MatchBoard.Tool.Hammer&&turn.Steps[0].Removed.Count==1,"Hammer should remove one target");
            Check(turn.Steps[0].IceBefore[3,3]-turn.Steps[0].IceAfter[3,3]==1,"Hammer should hit one ice layer");
            Check(b.Moves==24&&b.HammerCharges==1&&b.TntCharges==1,"Hammer charged normal move or wrong tool");
            Tracks(turn);b.Complete(turn);Stable(b);
            Check(b.TryUseTool(MatchBoard.Tool.Hammer,7,7,out turn),"Second hammer rejected");b.Complete(turn);
            var before=Snapshot(b);uint rng=(uint)RandomState.GetValue(b);
            Check(!b.TryUseTool(MatchBoard.Tool.Hammer,0,0,out _),"Exhausted hammer accepted");Same(b,before);Check((uint)RandomState.GetValue(b)==rng,"Exhausted hammer changed RNG");
            b=new MatchBoard(95);FillFixture(Cells(b));
            Check(b.TryUseTool(MatchBoard.Tool.Tnt,3,3,out turn),"TNT rejected");
            Check(turn.UsedTool==MatchBoard.Tool.Tnt&&turn.Steps[0].Removed.Count==25,"TNT area should be 5x5");
            Check(turn.Steps[0].Created.Count==0,"Tool blast must not manufacture match rewards");
            Check(b.Moves==24&&b.TntCharges==0&&b.HammerCharges==2,"TNT charged wrong budget");Tracks(turn);b.Complete(turn);Stable(b);
            Check(!b.TryUseTool(MatchBoard.Tool.Tnt,0,0,out _),"Exhausted TNT accepted");
            Check(!b.TryUseTool(MatchBoard.Tool.None,0,0,out _),"None tool accepted");
            Check(!b.TryUseTool(MatchBoard.Tool.Hammer,-1,0,out _),"Out-of-bounds tool accepted");Check(b.HammerCharges==2,"Invalid target spent hammer");
        });
        Run("locked tool targets are free to reject and hammer triggers existing boosters",()=>{
            var b=new MatchBoard(96);var first=Move(b);Check(first!=null,"Missing locking move");
            int locked=first.ReservedColumns[0];var snapshot=Snapshot(b);int moves=b.Moves;
            Check(!b.TryUseTool(MatchBoard.Tool.Hammer,locked,0,out _),"Locked hammer accepted");
            Check(!b.TryUseTool(MatchBoard.Tool.Tnt,locked,0,out _),"Locked TNT accepted");
            Check(b.HammerCharges==2&&b.TntCharges==1&&b.Moves==moves,"Rejected tool consumed budget");Same(b,snapshot);b.Complete(first);
            b=new MatchBoard(97);FillFixture(Cells(b));Powers(b)[3,3]=MatchBoard.Power.RowRocket;
            Check(b.TryUseTool(MatchBoard.Tool.Hammer,3,3,out var turn),"Hammer over rocket rejected");Check(turn.Steps[0].Activated.Contains(27),"Hammer did not trigger rocket");
            Check(turn.Steps[0].Removed.Count==8,"Hammered rocket must clear its row");Tracks(turn);b.Complete(turn);Stable(b);
            Check(VisualCatalog.ToolAsset(MatchBoard.Tool.Hammer)=="RoyalArt/hammer"&&VisualCatalog.ToolAsset(MatchBoard.Tool.Tnt)=="RoyalArt/tnt","Tool art mapping missing");
        });
        Run("TNT overlapping an in-flight neighbor rolls back the whole attempted blast",()=>{
            bool exercised=false;
            for(int seed=0;seed<100&&!exercised;seed++)
            {
                var b=new MatchBoard(seed);var first=Move(b);if(first==null)continue;
                int target=-1;
                for(int x=0;x<8&&target<0;x++)if(!b.Locked(x))for(int other=0;other<8;other++)if(b.Locked(other)&&Math.Abs(other-x)<=2){target=x;break;}
                if(target<0){b.Complete(first);continue;}
                var snapshot=Snapshot(b);var powers=(MatchBoard.Power[,])Powers(b).Clone();uint rng=(uint)RandomState.GetValue(b);int moves=b.Moves,goal=b.GoalCollected;
                Check(!b.TryUseTool(MatchBoard.Tool.Tnt,target,3,out var rejected),"Crossing TNT accepted");Check(rejected==null,"Rejected TNT leaked animation turn");
                Same(b,snapshot);Check((uint)RandomState.GetValue(b)==rng,"Rejected TNT changed RNG");
                Check(b.TntCharges==1&&b.HammerCharges==2&&b.Moves==moves&&b.GoalCollected==goal,"Rejected TNT changed charges or progress");
                for(int y=0;y<8;y++)for(int x=0;x<8;x++)Check(b.PowerAt(x,y)==powers[x,y],"Rejected TNT changed powers");
                b.Complete(first);Check(!b.HasActiveTurns,"Rejected TNT left reservation");exercised=true;
            }
            Check(exercised,"Crossing TNT fixture never exercised");
        });
        Console.WriteLine("::notice::PASS "+checks+" assertions. Pure C# only; not Unity UI, Android, live accounts or human acceptance.");
    }
}

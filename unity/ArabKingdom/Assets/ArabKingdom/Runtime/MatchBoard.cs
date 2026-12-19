using System;
using System.Collections.Generic;

namespace ArabKingdom
{
    // Pure simulation. No Unity types, network requests, currency, or legacy-save writes.
    public sealed class MatchBoard
    {
        public const int Width = 8, Height = 8, Kinds = 5;
        readonly int[,] cells = new int[Width, Height];
        public enum Tool { None, Hammer, Tnt }
        public int HammerCharges { get; private set; } = 2;
        public int TntCharges { get; private set; } = 1;
        public enum Power { None, RowRocket, ColumnRocket, Bomb, ColorBall, Propeller }
        readonly Power[,] powers = new Power[Width, Height];
        public Power PowerAt(int x,int y) => powers[x,y];
        readonly int[,] ice = new int[Width, Height];
        readonly int[] owners = new int[Width];
        uint randomState;
        // Explicit state makes refill repeatable across runtimes and rollback-safe on rejected turns.
        int NextKind()
        {
            randomState^=randomState<<13;randomState^=randomState>>17;randomState^=randomState<<5;
            return (int)(randomState%Kinds);
        }
        int nextId;
        public enum RoundState { Playing, Resolving, Won, Lost }
        public int Moves { get; private set; }
        public int Target { get; }
        public int TargetKind { get; }
        public int GoalCollected { get; private set; }
        public int IceAt(int x,int y) => ice[x,y];
        public int IceRemaining { get { int total=0;foreach(int hp in ice)total+=hp;return total; } }
        public bool GoalReached => GoalCollected>=Target && IceRemaining==0;
        public bool HasActiveTurns { get { for(int x=0;x<Width;x++)if(Locked(x))return true;return false; } }
        public RoundState State => HasActiveTurns ? RoundState.Resolving : GoalReached ? RoundState.Won : Moves==0 ? RoundState.Lost : RoundState.Playing;
        public bool AcceptingInput => Moves>0 && !GoalReached;
        public int Collected { get; private set; }
        public int this[int x, int y] => cells[x,y];
        public bool Locked(int x) => owners[x] != 0;
        public sealed class Fall
        {
            public int X, FromY, ToY, Kind;
            public Power Power;
        }
        public sealed class Effect
        {
            public Power Power;
            public Power Payload;
            public int Cell, Target=-1, Color=-1, Radius=2;
        }
        public sealed class Step
        {
            public Power[,] PowersBefore { get; internal set; }
            public Power[,] PowersAfter { get; internal set; }
            public readonly List<int> Created = new List<int>();
            public readonly List<Effect> Effects = new List<Effect>();
            public readonly List<int> Activated = new List<int>();
            public int[,] Before { get; internal set; }
            public int[,] After { get; internal set; }
            public int[,] IceBefore { get; internal set; }
            public int[,] IceAfter { get; internal set; }
            public readonly List<int> IceHits = new List<int>();
            public readonly List<int> Removed = new List<int>();
            public readonly List<Fall> Falls = new List<Fall>();
        }
        public sealed class Turn
        {
            internal MatchBoard Source;
            public Tool UsedTool { get; internal set; }
            public int Id { get; internal set; }
            public int Cleared { get; internal set; }
            public int GoalCredit { get; internal set; }
            public int Cascades { get; internal set; }
            public int AX, AY, BX, BY;
            public readonly List<int> ReservedColumns = new List<int>();
            public readonly List<Step> Steps = new List<Step>();
            public readonly List<int> Columns = new List<int>();
        }
        public MatchBoard(int seed, int moves=24, int target=int.MaxValue, int targetKind=-1, int[,] iceLayout=null)
        {
            if(moves<1 || target<1)throw new ArgumentOutOfRangeException("Round budgets must be positive");
            if(targetKind < -1 || targetKind>=Kinds)throw new ArgumentOutOfRangeException(nameof(targetKind));
            if(iceLayout!=null)
            {
                if(iceLayout.GetLength(0)!=Width || iceLayout.GetLength(1)!=Height)throw new ArgumentException("Ice layout must be 8x8");
                for(int y=0;y<Height;y++)for(int x=0;x<Width;x++)
                {
                    if(iceLayout[x,y]<0 || iceLayout[x,y]>2)throw new ArgumentException("Ice needs 0..2 layers");
                    ice[x,y]=iceLayout[x,y];
                }
            }
            Moves=moves;Target=target;TargetKind=targetKind;randomState=unchecked((uint)seed)^0x9E3779B9u;if(randomState==0)randomState=1;
            FillWithoutMatches();
            if(!HasLegalMove())ReshuffleIfStuck();
        }
        void FillWithoutMatches()
        {
            for (int y=0;y<Height;y++) for(int x=0;x<Width;x++)
            {
                int k;
                do { k=NextKind(); }
                while ((x>1 && cells[x-1,y]==k && cells[x-2,y]==k) ||
                       (y>1 && cells[x,y-1]==k && cells[x,y-2]==k) ||
                       (x>0 && y>0 && cells[x-1,y]==k && cells[x,y-1]==k && cells[x-1,y-1]==k));
                cells[x,y]=k;
            }
        }
        public bool HasLegalMove()
        {
            for(int y=0;y<Height;y++)for(int x=0;x<Width;x++)
            {
                if(Locked(x))continue;
                if(powers[x,y]!=Power.None)return true;
                if(x+1<Width && !Locked(x+1) && WouldMatch(x,y,x+1,y))return true;
                if(y+1<Height && WouldMatch(x,y,x,y+1))return true;
            }
            return false;
        }
        bool WouldMatch(int ax,int ay,int bx,int by)
        {
            if(powers[ax,ay]!=Power.None || powers[bx,by]!=Power.None)return true;
            Swap(ax,ay,bx,by);
            var matches=Matches();bool valid=matches.Contains(ay*Width+ax)||matches.Contains(by*Width+bx);
            Swap(ax,ay,bx,by);return valid;
        }
        // Idle only: never invalidate a snapshot already being animated by another turn.
        public bool ReshuffleIfStuck()
        {
            if(HasActiveTurns || !AcceptingInput || HasLegalMove())return false;
            for(int attempt=0;attempt<128;attempt++)
            {
                FillWithoutMatches();if(HasLegalMove())return true;
            }
            // Bounded deterministic fallback with a known vertical swap at (2,0) -> (2,1).
            for(int y=0;y<Height;y++)for(int x=0;x<Width;x++)cells[x,y]=(x+2*y)%Kinds;
            cells[0,0]=0;cells[1,0]=0;cells[2,0]=1;cells[2,1]=0;
            return true;
        }
        static bool Inside(int x,int y) => x>=0 && y>=0 && x<Width && y<Height;
        void Swap(int ax,int ay,int bx,int by)
        {
            int v=cells[ax,ay];cells[ax,ay]=cells[bx,by];cells[bx,by]=v;
            var power=powers[ax,ay];powers[ax,ay]=powers[bx,by];powers[bx,by]=power;
        }
        // Reward priority: line of five, T/L intersection, line of four, then square.
        Dictionary<int,Power> MatchRewards(HashSet<int> matches,int preferred)
        {
            var rewards=new Dictionary<int,Power>();var pending=new HashSet<int>(matches);
            while(pending.Count>0)
            {
                int start=Width*Height;foreach(int p in pending)if(p<start)start=p;
                var group=new HashSet<int>();var queue=new Queue<int>();queue.Enqueue(start);pending.Remove(start);
                while(queue.Count>0)
                {
                    int p=queue.Dequeue();group.Add(p);int x=p%Width,y=p/Width;
                    foreach(int next in new[]{p-1,p+1,p-Width,p+Width})
                    {
                        if(next<0 || next>=Width*Height || Math.Abs(next%Width-x)+Math.Abs(next/Width-y)!=1)continue;
                        if(pending.Contains(next)&&cells[next%Width,next/Width]==cells[x,y]){pending.Remove(next);queue.Enqueue(next);}
                    }
                }
                int bestH=0,bestV=0;
                foreach(int p in group)
                {
                    int x=p%Width,y=p/Width,h=0,v=0;
                    while(x+h<Width && group.Contains(y*Width+x+h))h++;
                    while(y+v<Height && group.Contains((y+v)*Width+x))v++;
                    bestH=Math.Max(bestH,h);bestV=Math.Max(bestV,v);
                }
                bool square=false,cross=false;
                foreach(int p in group)
                {
                    int x=p%Width,y=p/Width;
                    if(x+1<Width && y+1<Height && group.Contains(p+1)&&group.Contains(p+Width)&&group.Contains(p+Width+1))square=true;
                    int h=1,v=1;
                    for(int i=x-1;i>=0&&group.Contains(y*Width+i);i--)h++;
                    for(int i=x+1;i<Width&&group.Contains(y*Width+i);i++)h++;
                    for(int i=y-1;i>=0&&group.Contains(i*Width+x);i--)v++;
                    for(int i=y+1;i<Height&&group.Contains(i*Width+x);i++)v++;
                    if(h>=3&&v>=3)cross=true;
                }
                Power reward=bestH>=5||bestV>=5?Power.ColorBall:cross?Power.Bomb:bestH>=4||bestV>=4?(bestH>=bestV?Power.RowRocket:Power.ColumnRocket):square?Power.Propeller:Power.None;
                if(reward==Power.None)continue;
                int anchor=Width*Height;
                foreach(int p in group)if(powers[p%Width,p/Width]==Power.None && p<anchor)anchor=p;
                if(preferred>=0 && group.Contains(preferred)&&powers[preferred%Width,preferred/Width]==Power.None)anchor=preferred;
                if(anchor<Width*Height)rewards.Add(anchor,reward);
            }
            return rewards;
        }
        int CommonColor()
        {
            var counts=new int[Kinds];for(int y=0;y<Height;y++)for(int x=0;x<Width;x++)counts[cells[x,y]]++;
            int best=0;for(int k=1;k<Kinds;k++)if(counts[k]>counts[best])best=k;return best;
        }
        int FlightTarget(HashSet<int> hits,HashSet<int> protectedCells)
        {
            int best=-1,score=int.MinValue;
            for(int y=0;y<Height;y++)for(int x=0;x<Width;x++)
            {
                int p=y*Width+x;if(hits.Contains(p)||protectedCells.Contains(p)||Locked(x))continue;
                int value=ice[x,y]*100+(TargetKind>=0&&cells[x,y]==TargetKind?10:0);
                if(value>score){score=value;best=p;}
            }
            return best;
        }
        static bool Rocket(Power p) => p==Power.RowRocket || p==Power.ColumnRocket;
        Dictionary<int,List<Effect>> Combination(int a,int b)
        {
            var result=new Dictionary<int,List<Effect>>();
            if(a==b)return result;
            Power pa=powers[a%Width,a/Width],pb=powers[b%Width,b/Width];
            if(pa==Power.None||pb==Power.None)return result;
            var effects=new List<Effect>();
            if(pa==Power.ColorBall||pb==Power.ColorBall)
            {
                if(pa==pb)effects.Add(new Effect {Power=Power.ColorBall,Cell=b,Color=-2});
                else
                {
                    Power other=pa==Power.ColorBall?pb:pa;int color=CommonColor();
                    effects.Add(new Effect {Power=Power.ColorBall,Cell=b,Color=color});
                    for(int y=0;y<Height;y++)for(int x=0;x<Width;x++)if(cells[x,y]==color)effects.Add(new Effect {Power=other,Cell=y*Width+x});
                }
            }
            else if(pa==Power.Bomb && pb==Power.Bomb)effects.Add(new Effect {Power=Power.Bomb,Cell=b,Radius=3});
            else if((Rocket(pa)&&pb==Power.Bomb)||(Rocket(pb)&&pa==Power.Bomb))
            {
                for(int d=-1;d<=1;d++)
                {
                    if(b/Width+d>=0&&b/Width+d<Height)effects.Add(new Effect {Power=Power.RowRocket,Cell=(b/Width+d)*Width+b%Width});
                    if(b%Width+d>=0&&b%Width+d<Width)effects.Add(new Effect {Power=Power.ColumnRocket,Cell=b/Width*Width+b%Width+d});
                }
            }
            else if(pa==Power.Propeller||pb==Power.Propeller)
            {
                if(pa==pb)for(int i=0;i<3;i++)effects.Add(new Effect {Power=Power.Propeller,Cell=b});
                else effects.Add(new Effect {Power=Power.Propeller,Cell=b,Payload=pa==Power.Propeller?pb:pa});
            }
            else if(Rocket(pa)&&Rocket(pb))
            {
                effects.Add(new Effect {Power=Power.RowRocket,Cell=b});
                effects.Add(new Effect {Power=Power.ColumnRocket,Cell=b});
            }
            else return result;
            result[a]=effects;result[b]=new List<Effect>();return result;
        }
        void ExpandPowers(HashSet<int> hits,HashSet<int> protectedCells,Step step,Dictionary<int,List<Effect>> overrides)
        {
            var orderedHits=new List<int>(hits);orderedHits.Sort();
            var queue=new Queue<int>(orderedHits);var activated=new HashSet<int>();
            Action<int> hit=p=>{if(p>=0&&p<Width*Height&&!protectedCells.Contains(p)&&hits.Add(p))queue.Enqueue(p);};
            Action<Effect> apply=null;
            apply=effect=>
            {
                int x=effect.Cell%Width,y=effect.Cell/Width;step.Effects.Add(effect);hit(effect.Cell);
                if(Rocket(effect.Power))
                {
                    for(int i=0;i<Width;i++)hit(effect.Power==Power.RowRocket?y*Width+i:i*Width+x);
                }
                else if(effect.Power==Power.Bomb)
                {
                    for(int yy=Math.Max(0,y-effect.Radius);yy<=Math.Min(Height-1,y+effect.Radius);yy++)
                        for(int xx=Math.Max(0,x-effect.Radius);xx<=Math.Min(Width-1,x+effect.Radius);xx++)hit(yy*Width+xx);
                }
                else if(effect.Power==Power.ColorBall)
                {
                    int color=effect.Color<0?CommonColor():effect.Color;
                    for(int yy=0;yy<Height;yy++)for(int xx=0;xx<Width;xx++)if(effect.Color==-2||cells[xx,yy]==color)hit(yy*Width+xx);
                }
                else if(effect.Power==Power.Propeller)
                {
                    if(x>0)hit(effect.Cell-1);if(x+1<Width)hit(effect.Cell+1);
                    if(y>0)hit(effect.Cell-Width);if(y+1<Height)hit(effect.Cell+Width);
                    effect.Target=FlightTarget(hits,protectedCells);
                    if(effect.Target>=0)
                    {
                        hit(effect.Target);
                        if(effect.Payload!=Power.None)apply(new Effect {Power=effect.Payload,Cell=effect.Target});
                    }
                }
            };
            while(queue.Count>0)
            {
                int p=queue.Dequeue();
                if(protectedCells.Contains(p)||powers[p%Width,p/Width]==Power.None||!activated.Add(p))continue;
                step.Activated.Add(p);
                if(overrides!=null&&overrides.TryGetValue(p,out var effects)){foreach(var effect in effects)apply(effect);}
                else apply(new Effect {Power=powers[p%Width,p/Width],Cell=p});
            }
        }
        HashSet<int> Matches(bool includeLocked=false)
        {
            var found = new HashSet<int>();
            for(int y=0;y<Height;y++) for(int x=0;x<Width;x++)
            {
                if(!includeLocked && Locked(x)) continue;
                int kind=cells[x,y]; int n=1;
                while(x+n<Width && (includeLocked || !Locked(x+n)) && cells[x+n,y]==kind)n++;
                if(n>=3)for(int i=0;i<n;i++)found.Add(y*Width+x+i);
                n=1;while(y+n<Height && cells[x,y+n]==kind)n++;
                if(n>=3)for(int i=0;i<n;i++)found.Add((y+i)*Width+x);
            }
            for(int y=0;y<Height-1;y++)for(int x=0;x<Width-1;x++)
            {
                if(!includeLocked&&(Locked(x)||Locked(x+1)))continue;
                int k=cells[x,y];
                if(cells[x+1,y]==k&&cells[x,y+1]==k&&cells[x+1,y+1]==k)
                {found.Add(y*Width+x);found.Add(y*Width+x+1);found.Add((y+1)*Width+x);found.Add((y+1)*Width+x+1);}
            }
            return found;
        }
        public bool TrySwap(int ax,int ay,int bx,int by,out Turn turn) => TryAction(ax,ay,bx,by,Tool.None,out turn);
        public bool TryUseTool(Tool tool,int x,int y,out Turn turn)
        {
            turn=null;
            if(tool!=Tool.Hammer&&tool!=Tool.Tnt)return false;
            if((tool==Tool.Hammer&&HammerCharges==0)||(tool==Tool.Tnt&&TntCharges==0))return false;
            return TryAction(x,y,x,y,tool,out turn);
        }
        bool TryAction(int ax,int ay,int bx,int by,Tool tool,out Turn turn)
        {
            turn=null;
            bool toolUse=tool!=Tool.None;
            bool tap=ax==bx && ay==by;
            if(!AcceptingInput || !Inside(ax,ay)||!Inside(bx,by)||Locked(ax)||Locked(bx)||(!tap && Math.Abs(ax-bx)+Math.Abs(ay-by)!=1) || (tap && !toolUse && powers[ax,ay]==Power.None))return false;
            uint randomBefore=randomState;
            var before=(int[,])cells.Clone();
            var iceBefore=(int[,])ice.Clone();
            var powersBefore=(Power[,])powers.Clone();
            Swap(ax,ay,bx,by);
            var matches=toolUse?new HashSet<int>():Matches(true);
            if(toolUse)
            {
                int radius=tool==Tool.Tnt?2:0;
                for(int y=Math.Max(0,ay-radius);y<=Math.Min(Height-1,ay+radius);y++)
                    for(int x=Math.Max(0,ax-radius);x<=Math.Min(Width-1,ax+radius);x++)matches.Add(y*Width+x);
            }
            bool activate=powers[ax,ay]!=Power.None || powers[bx,by]!=Power.None;
            if(!activate && !matches.Contains(ay*Width+ax) && !matches.Contains(by*Width+bx)){Swap(ax,ay,bx,by);return false;}
            var initialRewards=toolUse?new Dictionary<int,Power>():MatchRewards(matches,by*Width+bx);
            if(activate){if(powers[ax,ay]!=Power.None)matches.Add(ay*Width+ax);if(powers[bx,by]!=Power.None)matches.Add(by*Width+bx);}
            var combo=Combination(ay*Width+ax,by*Width+bx);
            // Light + ordinary piece clears the color of the ordinary piece after swapping.
            if(activate && combo.Count==0 && !tap)
            {
                if(powers[ax,ay]==Power.ColorBall&&powers[bx,by]==Power.None)combo[ay*Width+ax]=new List<Effect>{new Effect{Power=Power.ColorBall,Cell=ay*Width+ax,Color=cells[bx,by]}};
                if(powers[bx,by]==Power.ColorBall&&powers[ax,ay]==Power.None)combo[by*Width+bx]=new List<Effect>{new Effect{Power=Power.ColorBall,Cell=by*Width+bx,Color=cells[ax,ay]}};
            }
            var result=new Turn {Source=this,UsedTool=tool,Id=++nextId,AX=ax,AY=ay,BX=bx,BY=by};
            var columns=new HashSet<int>{ax,bx};
            // Resolve synchronously, then reserve every touched column until presentation completes.
            // Other turns may animate concurrently in disjoint columns; no global input lock.
            while(matches.Count>0 && result.Cascades<64)
            {
                var step=new Step {Before=(int[,])cells.Clone(),IceBefore=(int[,])ice.Clone(),PowersBefore=(Power[,])powers.Clone()};
                if(tool==Tool.Tnt && result.Steps.Count==0)step.Effects.Add(new Effect {Power=Power.Bomb,Cell=ay*Width+ax,Radius=2});
                var rewards=result.Steps.Count==0?initialRewards:MatchRewards(matches,-1);
                var protectedCells=new HashSet<int>(rewards.Keys);
                ExpandPowers(matches,protectedCells,step,result.Steps.Count==0?combo:null);
                matches.ExceptWith(protectedCells);
                // A match crossing an in-flight column must not be silently truncated.
                // Reject atomically; no animation may mutate another turn's reserved state.
                foreach(int p in matches)if(Locked(p%Width))
                {
                    Array.Copy(before,cells,before.Length);Array.Copy(iceBefore,ice,iceBefore.Length);Array.Copy(powersBefore,powers,powersBefore.Length);randomState=randomBefore;
                    return false;
                }
                foreach(var reward in rewards){powers[reward.Key%Width,reward.Key/Width]=reward.Value;step.Created.Add(reward.Key);columns.Add(reward.Key%Width);}
                step.Removed.AddRange(matches);
                result.Steps.Add(step);
                result.Cascades++;result.Cleared+=matches.Count;
                foreach(int p in matches)
                {
                    int x=p%Width,y=p/Width;
                    if(TargetKind<0 || cells[x,y]==TargetKind)result.GoalCredit++;
                    if(ice[x,y]>0){ice[x,y]--;step.IceHits.Add(p);}
                    cells[x,y]=-1;powers[x,y]=Power.None;columns.Add(x);
                }
                var fallingColumns=new List<int>(columns);fallingColumns.Sort();
                foreach(int x in fallingColumns)
                {
                    int write=0;
                    for(int y=0;y<Height;y++)if(cells[x,y]>=0)
                    {
                        int kind=cells[x,y];
                        step.Falls.Add(new Fall {X=x,FromY=y,ToY=write,Kind=kind,Power=powers[x,y]});
                        powers[x,write]=powers[x,y];cells[x,write++]=kind;
                    }
                    int spawn=Height;
                    while(write<Height)
                    {
                        int kind=NextKind();
                        step.Falls.Add(new Fall {X=x,FromY=spawn++,ToY=write,Kind=kind});
                        powers[x,write]=Power.None;cells[x,write++]=kind;
                    }
                }
                step.PowersAfter=(Power[,])powers.Clone();
                step.After=(int[,])cells.Clone();
                step.IceAfter=(int[,])ice.Clone();
                matches=Matches(true);
            }
            // Pathological refill guard: rollback is preferable to exposing an unresolved board.
            if(matches.Count>0)
            {
                Array.Copy(before,cells,before.Length);
                Array.Copy(iceBefore,ice,iceBefore.Length);Array.Copy(powersBefore,powers,powersBefore.Length);randomState=randomBefore;
                return false;
            }
            var reserved=new HashSet<int>(columns);
            foreach(int x in columns){if(x>0)reserved.Add(x-1);if(x+1<Width)reserved.Add(x+1);}
            foreach(int x in reserved)if(Locked(x)){Array.Copy(before,cells,before.Length);Array.Copy(iceBefore,ice,iceBefore.Length);Array.Copy(powersBefore,powers,powersBefore.Length);randomState=randomBefore;return false;}
            foreach(int x in reserved){owners[x]=result.Id;result.ReservedColumns.Add(x);}
            foreach(int x in columns)result.Columns.Add(x);
            if(tool==Tool.Hammer)HammerCharges--;else if(tool==Tool.Tnt)TntCharges--;else Moves--;
            Collected+=result.Cleared;GoalCollected+=result.GoalCredit;turn=result;return true;
        }
        public void Complete(Turn turn)
        {
            if(turn==null || turn.Source!=this)return;
            foreach(int x in turn.ReservedColumns)if(owners[x]==turn.Id)owners[x]=0;
        }
    }
}

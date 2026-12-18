using System;
using System.Collections.Generic;

namespace ArabKingdom
{
    // Pure simulation. No Unity types, network requests, currency, or legacy-save writes.
    public sealed class MatchBoard
    {
        public const int Width = 8, Height = 8, Kinds = 5;
        readonly int[,] cells = new int[Width, Height];
        public enum Power { None, RowRocket, ColumnRocket }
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
        public sealed class Step
        {
            public Power[,] PowersBefore { get; internal set; }
            public Power[,] PowersAfter { get; internal set; }
            public readonly List<int> Created = new List<int>();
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
                       (y>1 && cells[x,y-1]==k && cells[x,y-2]==k));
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
        // One rocket for each connected same-color match group containing a straight run of four.
        Dictionary<int,Power> RocketRewards(HashSet<int> matches,int preferred)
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
                if(bestH<4 && bestV<4)continue;
                int anchor=Width*Height;
                foreach(int p in group)if(powers[p%Width,p/Width]==Power.None && p<anchor)anchor=p;
                if(preferred>=0 && group.Contains(preferred)&&powers[preferred%Width,preferred/Width]==Power.None)anchor=preferred;
                if(anchor<Width*Height)rewards.Add(anchor,bestH>=bestV?Power.RowRocket:Power.ColumnRocket);
            }
            return rewards;
        }
        void ExpandRockets(HashSet<int> hits,HashSet<int> protectedCells,Step step)
        {
            var queue=new Queue<int>(hits);var activated=new HashSet<int>();
            while(queue.Count>0)
            {
                int p=queue.Dequeue(),x=p%Width,y=p/Width;
                if(protectedCells.Contains(p)||powers[x,y]==Power.None||!activated.Add(p))continue;
                step.Activated.Add(p);bool horizontal=powers[x,y]==Power.RowRocket;
                for(int i=0;i<(horizontal?Width:Height);i++)
                {
                    int next=horizontal?y*Width+i:i*Width+x;
                    if(!protectedCells.Contains(next)&&hits.Add(next))queue.Enqueue(next);
                }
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
            return found;
        }
        public bool TrySwap(int ax,int ay,int bx,int by,out Turn turn)
        {
            turn=null;
            bool tap=ax==bx && ay==by;
            if(!AcceptingInput || !Inside(ax,ay)||!Inside(bx,by)||Locked(ax)||Locked(bx)||(!tap && Math.Abs(ax-bx)+Math.Abs(ay-by)!=1) || (tap && powers[ax,ay]==Power.None))return false;
            uint randomBefore=randomState;
            var before=(int[,])cells.Clone();
            var iceBefore=(int[,])ice.Clone();
            var powersBefore=(Power[,])powers.Clone();
            Swap(ax,ay,bx,by);
            var matches=Matches(true);
            bool activate=powers[ax,ay]!=Power.None || powers[bx,by]!=Power.None;
            if(!activate && !matches.Contains(ay*Width+ax) && !matches.Contains(by*Width+bx)){Swap(ax,ay,bx,by);return false;}
            var initialRewards=RocketRewards(matches,by*Width+bx);
            if(activate){if(powers[ax,ay]!=Power.None)matches.Add(ay*Width+ax);if(powers[bx,by]!=Power.None)matches.Add(by*Width+bx);}
            var result=new Turn {Source=this,Id=++nextId,AX=ax,AY=ay,BX=bx,BY=by};
            var columns=new HashSet<int>{ax,bx};
            // Resolve synchronously, then reserve every touched column until presentation completes.
            // Other turns may animate concurrently in disjoint columns; no global input lock.
            while(matches.Count>0 && result.Cascades<64)
            {
                var step=new Step {Before=(int[,])cells.Clone(),IceBefore=(int[,])ice.Clone(),PowersBefore=(Power[,])powers.Clone()};
                var rewards=result.Steps.Count==0?initialRewards:RocketRewards(matches,-1);
                var protectedCells=new HashSet<int>(rewards.Keys);
                ExpandRockets(matches,protectedCells,step);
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
                foreach(int x in columns)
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
            Moves--;Collected+=result.Cleared;GoalCollected+=result.GoalCredit;turn=result;return true;
        }
        public void Complete(Turn turn)
        {
            if(turn==null || turn.Source!=this)return;
            foreach(int x in turn.ReservedColumns)if(owners[x]==turn.Id)owners[x]=0;
        }
    }
}

using System;
using System.Collections.Generic;

namespace ArabKingdom
{
    // Pure simulation. No Unity types, network requests, currency, or legacy-save writes.
    public sealed class MatchBoard
    {
        public const int Width = 8, Height = 8, Kinds = 5;
        readonly int[,] cells = new int[Width, Height];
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
        }
        public sealed class Step
        {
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
                if(x+1<Width && !Locked(x+1) && WouldMatch(x,y,x+1,y))return true;
                if(y+1<Height && WouldMatch(x,y,x,y+1))return true;
            }
            return false;
        }
        bool WouldMatch(int ax,int ay,int bx,int by)
        {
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
        void Swap(int ax,int ay,int bx,int by) { int v=cells[ax,ay];cells[ax,ay]=cells[bx,by];cells[bx,by]=v; }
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
            if(!AcceptingInput || !Inside(ax,ay)||!Inside(bx,by)||Locked(ax)||Locked(bx)||Math.Abs(ax-bx)+Math.Abs(ay-by)!=1)return false;
            uint randomBefore=randomState;
            var before=(int[,])cells.Clone();
            var iceBefore=(int[,])ice.Clone();
            Swap(ax,ay,bx,by);
            var matches=Matches(true);
            if(!matches.Contains(ay*Width+ax) && !matches.Contains(by*Width+bx)){Swap(ax,ay,bx,by);return false;}
            var result=new Turn {Source=this,Id=++nextId,AX=ax,AY=ay,BX=bx,BY=by};
            var columns=new HashSet<int>{ax,bx};
            // Resolve synchronously, then reserve every touched column until presentation completes.
            // Other turns may animate concurrently in disjoint columns; no global input lock.
            while(matches.Count>0 && result.Cascades<64)
            {
                // A match crossing an in-flight column must not be silently truncated.
                // Reject atomically; no animation may mutate another turn's reserved state.
                foreach(int p in matches)if(Locked(p%Width))
                {
                    Array.Copy(before,cells,before.Length);Array.Copy(iceBefore,ice,iceBefore.Length);randomState=randomBefore;
                    return false;
                }
                var step=new Step {Before=(int[,])cells.Clone(),IceBefore=(int[,])ice.Clone()};
                step.Removed.AddRange(matches);
                result.Steps.Add(step);
                result.Cascades++;result.Cleared+=matches.Count;
                foreach(int p in matches)
                {
                    int x=p%Width,y=p/Width;
                    if(TargetKind<0 || cells[x,y]==TargetKind)result.GoalCredit++;
                    if(ice[x,y]>0){ice[x,y]--;step.IceHits.Add(p);}
                    cells[x,y]=-1;columns.Add(x);
                }
                foreach(int x in columns)
                {
                    int write=0;
                    for(int y=0;y<Height;y++)if(cells[x,y]>=0)
                    {
                        int kind=cells[x,y];
                        step.Falls.Add(new Fall {X=x,FromY=y,ToY=write,Kind=kind});
                        cells[x,write++]=kind;
                    }
                    int spawn=Height;
                    while(write<Height)
                    {
                        int kind=NextKind();
                        step.Falls.Add(new Fall {X=x,FromY=spawn++,ToY=write,Kind=kind});
                        cells[x,write++]=kind;
                    }
                }
                step.After=(int[,])cells.Clone();
                step.IceAfter=(int[,])ice.Clone();
                matches=Matches(true);
            }
            // Pathological refill guard: rollback is preferable to exposing an unresolved board.
            if(matches.Count>0)
            {
                Array.Copy(before,cells,before.Length);
                Array.Copy(iceBefore,ice,iceBefore.Length);randomState=randomBefore;
                return false;
            }
            var reserved=new HashSet<int>(columns);
            foreach(int x in columns){if(x>0)reserved.Add(x-1);if(x+1<Width)reserved.Add(x+1);}
            foreach(int x in reserved)if(Locked(x)){Array.Copy(before,cells,before.Length);Array.Copy(iceBefore,ice,iceBefore.Length);randomState=randomBefore;return false;}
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

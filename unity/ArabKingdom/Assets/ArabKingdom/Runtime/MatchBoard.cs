using System;
using System.Collections.Generic;

namespace ArabKingdom
{
    // Pure simulation. No Unity types, network requests, currency, or legacy-save writes.
    public sealed class MatchBoard
    {
        public const int Width = 8, Height = 8, Kinds = 5;
        readonly int[,] cells = new int[Width, Height];
        readonly int[] owners = new int[Width];
        readonly Random random;
        int nextId;
        public int Moves { get; private set; } = 24;
        public int Collected { get; private set; }
        public int this[int x, int y] => cells[x,y];
        public bool Locked(int x) => owners[x] != 0;
        public sealed class Turn
        {
            public int Id { get; internal set; }
            public int Cleared { get; internal set; }
            public int Cascades { get; internal set; }
            public readonly List<int> Columns = new List<int>();
        }
        public MatchBoard(int seed)
        {
            random = new Random(seed);
            for (int y=0;y<Height;y++) for(int x=0;x<Width;x++)
            {
                int k;
                do { k=random.Next(Kinds); }
                while ((x>1 && cells[x-1,y]==k && cells[x-2,y]==k) ||
                       (y>1 && cells[x,y-1]==k && cells[x,y-2]==k));
                cells[x,y]=k;
            }
        }
        static bool Inside(int x,int y) => x>=0 && y>=0 && x<Width && y<Height;
        void Swap(int ax,int ay,int bx,int by) { int v=cells[ax,ay];cells[ax,ay]=cells[bx,by];cells[bx,by]=v; }
        HashSet<int> Matches()
        {
            var found = new HashSet<int>();
            for(int y=0;y<Height;y++) for(int x=0;x<Width;x++)
            {
                if(Locked(x)) continue;
                int kind=cells[x,y]; int n=1;
                while(x+n<Width && !Locked(x+n) && cells[x+n,y]==kind)n++;
                if(n>=3)for(int i=0;i<n;i++)found.Add(y*Width+x+i);
                n=1;while(y+n<Height && cells[x,y+n]==kind)n++;
                if(n>=3)for(int i=0;i<n;i++)found.Add((y+i)*Width+x);
            }
            return found;
        }
        public bool TrySwap(int ax,int ay,int bx,int by,out Turn turn)
        {
            turn=null;
            if(Moves<=0 || !Inside(ax,ay)||!Inside(bx,by)||Locked(ax)||Locked(bx)||Math.Abs(ax-bx)+Math.Abs(ay-by)!=1)return false;
            var before=(int[,])cells.Clone();
            Swap(ax,ay,bx,by);
            var matches=Matches();
            if(matches.Count==0){Swap(ax,ay,bx,by);return false;}
            var result=new Turn {Id=++nextId};
            var columns=new HashSet<int>{ax,bx};
            // Resolve synchronously, then reserve every touched column until presentation completes.
            // Other turns may animate concurrently in disjoint columns; no global input lock.
            while(matches.Count>0 && result.Cascades<64)
            {
                result.Cascades++;result.Cleared+=matches.Count;
                foreach(int p in matches){cells[p%Width,p/Width]=-1;columns.Add(p%Width);}
                foreach(int x in columns)
                {
                    int write=0;
                    for(int y=0;y<Height;y++)if(cells[x,y]>=0)cells[x,write++]=cells[x,y];
                    while(write<Height)cells[x,write++]=random.Next(Kinds);
                }
                matches=Matches();
            }
            // Pathological refill guard: rollback is preferable to exposing an unresolved board.
            if(matches.Count>0)
            {
                Array.Copy(before,cells,before.Length);
                return false;
            }
            foreach(int x in columns){owners[x]=result.Id;result.Columns.Add(x);}
            Moves--;Collected+=result.Cleared;turn=result;return true;
        }
        public void Complete(Turn turn)
        {
            if(turn==null)return;
            foreach(int x in turn.Columns)if(owners[x]==turn.Id)owners[x]=0;
        }
    }
}

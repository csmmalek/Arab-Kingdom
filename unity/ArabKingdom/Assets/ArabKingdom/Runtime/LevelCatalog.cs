using System;
namespace ArabKingdom
{
    // Original prototype balancing. Not the existing web catalog or Dream Games levels.
    public sealed class LevelSpec
    {
        public int Number { get; }
        public int Seed { get; }
        public int Moves { get; }
        public int Target { get; }
        public int TargetKind { get; }
        public int[,] CreateIceLayout()
        {
            var ice=new int[8,8];
            if(Number<3)return ice;
            for(int i=0;i<Math.Min(12,Number+1);i++)ice[(i*3)%8,1+i/4]=Number>=7?2:1;
            return ice;
        }
        public MatchBoard CreateBoard() => new MatchBoard(Seed,Moves,Target,TargetKind,CreateIceLayout());
        public LevelSpec(int number,int seed,int moves,int target,int targetKind=-1)
        { Number=number;Seed=seed;Moves=moves;Target=target;TargetKind=targetKind; }
    }
    public static class LevelCatalog
    {
        public const int Count=12;
        public static LevelSpec Get(int number)
        {
            if(number<1 || number>Count)throw new ArgumentOutOfRangeException(nameof(number));
            return new LevelSpec(number,197903+number*7919,26-(number-1)/3,number==1?54:12+number*2,number==1?-1:(number-2)%MatchBoard.Kinds);
        }
    }
}

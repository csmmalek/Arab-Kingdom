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
        public LevelSpec(int number,int seed,int moves,int target)
        { Number=number;Seed=seed;Moves=moves;Target=target; }
    }
    public static class LevelCatalog
    {
        public const int Count=12;
        public static LevelSpec Get(int number)
        {
            if(number<1 || number>Count)throw new ArgumentOutOfRangeException(nameof(number));
            return new LevelSpec(number,197903+number*7919,26-(number-1)/3,45+number*9);
        }
    }
}

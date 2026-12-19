using System;
namespace ArabKingdom
{
    // User-supplied sheets. IDs stay unchanged; only the visual mapping/goal labels change.
    public static class VisualCatalog
    {
        static readonly string[] Gems={"gold","blue","green","red","purple"};
        public static string GemAsset(int kind)
        {
            if(kind<0||kind>=Gems.Length)throw new ArgumentOutOfRangeException(nameof(kind));
            return "RoyalArt/"+Gems[kind];
        }
        public static string GemLabel(int kind)
        {
            if(kind<0||kind>=Gems.Length)throw new ArgumentOutOfRangeException(nameof(kind));
            return Gems[kind].ToUpperInvariant();
        }
        public static string PowerAsset(MatchBoard.Power power)
        {
            switch(power)
            {
                case MatchBoard.Power.None:return null;
                case MatchBoard.Power.RowRocket:return "RoyalArt/rocket-row";
                case MatchBoard.Power.ColumnRocket:return "RoyalArt/rocket-column";
                case MatchBoard.Power.Bomb:return "RoyalArt/bomb";
                case MatchBoard.Power.ColorBall:return "RoyalArt/rainbow";
                case MatchBoard.Power.Propeller:return "RoyalArt/propeller";
                default:throw new ArgumentOutOfRangeException(nameof(power));
            }
        }
        public static string ToolAsset(MatchBoard.Tool tool)
        {
            switch(tool)
            {
                case MatchBoard.Tool.None:return null;
                case MatchBoard.Tool.Hammer:return "RoyalArt/hammer";
                case MatchBoard.Tool.Tnt:return "RoyalArt/tnt";
                default:throw new ArgumentOutOfRangeException(nameof(tool));
            }
        }
    }
}

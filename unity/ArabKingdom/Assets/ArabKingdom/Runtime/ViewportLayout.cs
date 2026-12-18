using System;
namespace ArabKingdom
{
    // Pure screen-pixel math; testable without Unity or a mocked phone.
    public struct ViewportLayout
    {
        public float Left,Bottom,Right,Top,ContentScale;
        public static ViewportLayout Fit(float width,float height,float x,float y,float safeWidth,float safeHeight)
        {
            if(width<=0||height<=0||float.IsNaN(width)||float.IsNaN(height)||float.IsInfinity(width)||float.IsInfinity(height))throw new ArgumentOutOfRangeException("Screen size must be finite and positive");
            if(float.IsNaN(x)||float.IsNaN(y)||float.IsNaN(safeWidth)||float.IsNaN(safeHeight)||float.IsInfinity(x)||float.IsInfinity(y)||float.IsInfinity(safeWidth)||float.IsInfinity(safeHeight))throw new ArgumentOutOfRangeException("Safe rectangle must be finite");
            float left=Math.Max(0,Math.Min(width,x)),bottom=Math.Max(0,Math.Min(height,y));
            float right=Math.Max(left,Math.Min(width,x+Math.Max(0,safeWidth))),top=Math.Max(bottom,Math.Min(height,y+Math.Max(0,safeHeight)));
            // Some editor/device transitions briefly report an empty safe area.
            if(right<=left||top<=bottom){left=0;bottom=0;right=width;top=height;}
            return new ViewportLayout {Left=left/width,Bottom=bottom/height,Right=right/width,Top=top/height,
                ContentScale=Math.Min((right-left)/430f,(top-bottom)/800f)/(width/430f)};
        }
    }
}

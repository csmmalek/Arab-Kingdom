using UnityEngine;
namespace ArabKingdom
{
    public sealed class SafeAreaView : MonoBehaviour
    {
        RectTransform content;Rect previous;int width,height;
        public void Initialize(RectTransform value){content=value;Apply();}
        void Update(){if(content!=null&&(width!=Screen.width||height!=Screen.height||previous!=Screen.safeArea))Apply();}
        void Apply()
        {
            if(Screen.width<1||Screen.height<1)return;
            width=Screen.width;height=Screen.height;previous=Screen.safeArea;
            var layout=ViewportLayout.Fit(width,height,previous.x,previous.y,previous.width,previous.height);
            var rect=(RectTransform)transform;rect.anchorMin=new Vector2(layout.Left,layout.Bottom);rect.anchorMax=new Vector2(layout.Right,layout.Top);rect.offsetMin=rect.offsetMax=Vector2.zero;
            content.anchorMin=content.anchorMax=new Vector2(.5f,.5f);content.anchoredPosition=Vector2.zero;
            content.sizeDelta=new Vector2(430,800);content.localScale=Vector3.one*layout.ContentScale;
        }
    }
}

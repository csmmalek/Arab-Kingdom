using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;
namespace ArabKingdom
{
    // Per-screen transient visuals only. Pool exhaustion never rejects or delays a game turn.
    public sealed class TransientImagePool
    {
        readonly Stack<Image> idle=new Stack<Image>();
        readonly HashSet<Image> active=new HashSet<Image>();
        readonly Transform storage;readonly Font font;
        const int RetainLimit=192;
        public TransientImagePool(Transform owner,int warmCount=64)
        {
            var holder=new GameObject("Transient pool",typeof(RectTransform));holder.transform.SetParent(owner,false);storage=holder.transform;
            font=Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
            for(int i=0;i<warmCount;i++)idle.Push(Create());
        }
        Image Create()
        {
            var go=new GameObject("Pooled image",typeof(RectTransform),typeof(Image));go.transform.SetParent(storage,false);
            var badge=new GameObject("Badge",typeof(RectTransform),typeof(Text));badge.transform.SetParent(go.transform,false);
            var text=badge.GetComponent<Text>();text.font=font;text.fontSize=20;text.alignment=TextAnchor.MiddleCenter;text.raycastTarget=false;text.fontStyle=FontStyle.Bold;text.color=new Color(.9f,.12f,.4f);
            var rect=badge.GetComponent<RectTransform>();rect.anchorMin=rect.anchorMax=new Vector2(.5f,.5f);rect.sizeDelta=new Vector2(36,22);rect.anchoredPosition=new Vector2(0,-10);
            go.SetActive(false);return go.GetComponent<Image>();
        }
        public Image Rent(Transform parent,string name,Vector2 position,Vector2 size,Color color)
        {
            var image=idle.Count>0?idle.Pop():Create();active.Add(image);image.transform.SetParent(parent,false);image.name=name;
            var rect=image.rectTransform;rect.anchorMin=rect.anchorMax=new Vector2(.5f,.5f);rect.pivot=new Vector2(.5f,.5f);rect.sizeDelta=size;rect.anchoredPosition=position;rect.localScale=Vector3.one;rect.localRotation=Quaternion.identity;
            image.sprite=null;image.color=color;image.enabled=true;image.raycastTarget=false;image.GetComponentInChildren<Text>(true).text="";image.gameObject.SetActive(true);return image;
        }
        public void Return(Image image)
        {
            if(image==null||!active.Remove(image))return;
            image.gameObject.SetActive(false);image.transform.SetParent(storage,false);
            if(idle.Count<RetainLimit)idle.Push(image);else Object.Destroy(image.gameObject);
        }
        public void ReleaseAll(){foreach(var image in new List<Image>(active))Return(image);}
    }
}

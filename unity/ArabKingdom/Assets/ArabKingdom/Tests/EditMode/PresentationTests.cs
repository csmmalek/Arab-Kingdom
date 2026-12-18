using NUnit.Framework;
using UnityEngine;
namespace ArabKingdom.Tests
{
    public sealed class PresentationTests
    {
        [Test] public void ShortPhoneContentFitsItsSafeRectangle()
        {
            var layout=ViewportLayout.Fit(320,568,0,20,320,528);
            Assert.LessOrEqual(800*layout.ContentScale*(320f/430),528.01f);
            Assert.LessOrEqual(430*layout.ContentScale*(320f/430),320.01f);
            Assert.Greater(layout.ContentScale,0);
        }
        [Test] public void TransientPoolResetsAndReusesVisualsWithoutDoubleRental()
        {
            var root=new GameObject("Pool test",typeof(RectTransform));
            try
            {
                var pool=new TransientImagePool(root.transform,1);
                var first=pool.Rent(root.transform,"First",Vector2.one,new Vector2(44,44),Color.red);
                first.transform.localScale=Vector3.one*.2f;first.transform.localRotation=Quaternion.Euler(0,0,45);
                pool.Return(first);pool.Return(first);
                var reused=pool.Rent(root.transform,"Reused",Vector2.zero,new Vector2(8,396),Color.yellow);
                Assert.AreSame(first,reused);Assert.AreEqual(Vector3.one,reused.transform.localScale);
                Assert.AreEqual(Quaternion.identity,reused.transform.localRotation);Assert.False(reused.raycastTarget);
                var other=pool.Rent(root.transform,"Other",Vector2.zero,Vector2.one,Color.white);
                Assert.AreNotSame(reused,other);pool.ReleaseAll();Assert.False(reused.gameObject.activeSelf);Assert.False(other.gameObject.activeSelf);
            }
            finally{Object.DestroyImmediate(root);}
        }
    }
}

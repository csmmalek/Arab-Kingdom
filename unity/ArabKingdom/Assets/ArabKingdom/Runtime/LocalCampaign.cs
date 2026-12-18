using UnityEngine;
namespace ArabKingdom
{
    // Deliberately isolated from web localStorage, cloud accounts, coins and stars.
    public static class LocalCampaign
    {
        const string ProgressKey="arab-kingdom.unity.prototype.campaign.v1";
        public static int CurrentLevel => Mathf.Clamp(PlayerPrefs.GetInt(ProgressKey,1),1,LevelCatalog.Count);
        public static void Complete(int level)
        {
            if(level!=CurrentLevel || level>=LevelCatalog.Count)return;
            PlayerPrefs.SetInt(ProgressKey,level+1);PlayerPrefs.Save();
        }
    }
}

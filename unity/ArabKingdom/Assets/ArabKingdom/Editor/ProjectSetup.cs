#if UNITY_EDITOR
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
namespace ArabKingdom.Editor
{
    public static class ProjectSetup
    {
        [MenuItem("Arab Kingdom/Prepare prototype scene")]
        public static void Prepare()
        {
            if(!EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo())return;
            const string folder="Assets/ArabKingdom/Scenes";
            if(!AssetDatabase.IsValidFolder(folder))AssetDatabase.CreateFolder("Assets/ArabKingdom","Scenes");
            const string scenePath=folder+"/Kingdom.unity";
            // Never overwrite a scene already authored by the owner.
            if(AssetDatabase.LoadAssetAtPath<SceneAsset>(scenePath)==null)
            {
                var scene=EditorSceneManager.NewScene(NewSceneSetup.EmptyScene,NewSceneMode.Single);
                EditorSceneManager.SaveScene(scene,scenePath);
            }
            else EditorSceneManager.OpenScene(scenePath);
            EditorBuildSettings.scenes=new[]{new EditorBuildSettingsScene(scenePath,true)};
            PlayerSettings.companyName="Arab Kingdom";
            PlayerSettings.productName="Arab Kingdom Unity Prototype";
            PlayerSettings.defaultInterfaceOrientation=ScreenOrientation.Portrait;
            // Separate installation: do not overwrite the existing signed Android app or its data.
            PlayerSettings.SetApplicationIdentifier(BuildTargetGroup.Android,"com.arabkingdom.unityprototype");
            AssetDatabase.SaveAssets();
            Debug.Log("Prototype scene ready. Press Play. This command does not build an APK or connect cloud accounts.");
        }
    }
}
#endif

#if UNITY_EDITOR
using System;
using System.IO;
using UnityEditor;
using UnityEditor.Build.Reporting;
using UnityEditor.SceneManagement;
using UnityEngine;
namespace ArabKingdom.Editor
{
    public static class UnityPreviewBuild
    {
        static string Argument(string name)
        {
            var args=Environment.GetCommandLineArgs();
            for(int i=0;i<args.Length-1;i++)if(args[i]==name)return args[i+1];
            return null;
        }
        [Serializable] sealed class Evidence
        {
            public string engine="Unity",appId="com.arabkingdom.unityprototype",sourceCommit,editorVersion,output;
            public bool preview=true,finalAcceptance=false;
            public ulong bytes;
        }
        // CI entry point only. Never call the old Capacitor packaging path from here.
        public static void Build()
        {
            if(Argument("-authorizedUnityPreview")!="true")throw new InvalidOperationException("Explicit Unity preview authorization required");
            if(EditorUserBuildSettings.activeBuildTarget!=BuildTarget.Android)throw new InvalidOperationException("Android module/active target required");
            string output=Argument("-customBuildPath");
            if(string.IsNullOrEmpty(output)||Path.GetExtension(output)!=".apk")throw new InvalidOperationException("APK output path required");
            if(!int.TryParse(Argument("-androidVersionCode"),out int version)||version<1)throw new InvalidOperationException("Positive preview version required");
            const string folder="Assets/ArabKingdom/Scenes";
            if(!AssetDatabase.IsValidFolder(folder))AssetDatabase.CreateFolder("Assets/ArabKingdom","Scenes");
            const string scenePath=folder+"/Kingdom.unity";
            if(AssetDatabase.LoadAssetAtPath<SceneAsset>(scenePath)==null)
            {
                var scene=EditorSceneManager.NewScene(NewSceneSetup.EmptyScene,NewSceneMode.Single);
                if(!EditorSceneManager.SaveScene(scene,scenePath))throw new InvalidOperationException("Could not save bootstrap scene");
            }
            EditorBuildSettings.scenes=new[]{new EditorBuildSettingsScene(scenePath,true)};
            PlayerSettings.companyName="Arab Kingdom";PlayerSettings.productName="Arab Kingdom Unity Preview";
            PlayerSettings.SetApplicationIdentifier(BuildTargetGroup.Android,"com.arabkingdom.unityprototype");
            PlayerSettings.defaultInterfaceOrientation=ScreenOrientation.Portrait;
            PlayerSettings.SetScriptingBackend(BuildTargetGroup.Android,ScriptingImplementation.IL2CPP);
            PlayerSettings.Android.targetArchitectures=AndroidArchitecture.ARMv7|AndroidArchitecture.ARM64;
            PlayerSettings.Android.minSdkVersion=AndroidSdkVersions.AndroidApiLevel23;
            PlayerSettings.Android.bundleVersionCode=version;PlayerSettings.bundleVersion="0.1."+version;
            EditorUserBuildSettings.buildAppBundle=false;EditorUserBuildSettings.exportAsGoogleAndroidProject=false;
            Directory.CreateDirectory(Path.GetDirectoryName(Path.GetFullPath(output)));AssetDatabase.SaveAssets();
            var report=BuildPipeline.BuildPlayer(new BuildPlayerOptions {scenes=new[]{scenePath},locationPathName=output,target=BuildTarget.Android,options=BuildOptions.Development});
            if(report.summary.result!=BuildResult.Succeeded || !File.Exists(output))throw new InvalidOperationException("Unity APK build failed: "+report.summary.result);
            File.WriteAllText(Path.Combine(Path.GetDirectoryName(output),"unity-preview-build.json"),JsonUtility.ToJson(new Evidence {
                sourceCommit=Argument("-sourceCommit"),editorVersion=Application.unityVersion,output=Path.GetFileName(output),bytes=report.summary.totalSize
            },true));
            Debug.Log("Unity preview APK built. Account migration and final acceptance remain pending.");
        }
    }
}
#endif

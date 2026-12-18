#if UNITY_EDITOR
using UnityEditor;
using UnityEngine;
namespace ArabKingdom.Editor
{
    public sealed class RoyalArtImporter : AssetPostprocessor
    {
        void OnPreprocessTexture()
        {
            if(!assetPath.StartsWith("Assets/ArabKingdom/Resources/RoyalArt/") || !assetPath.EndsWith(".png"))return;
            var importer=(TextureImporter)assetImporter;
            importer.textureType=TextureImporterType.Sprite;importer.spriteImportMode=SpriteImportMode.Single;
            importer.spritePixelsPerUnit=100;importer.alphaSource=TextureImporterAlphaSource.FromInput;
            importer.alphaIsTransparency=true;importer.mipmapEnabled=false;importer.filterMode=FilterMode.Bilinear;
            importer.maxTextureSize=256;importer.textureCompression=TextureImporterCompression.Uncompressed;
        }
    }
}
#endif

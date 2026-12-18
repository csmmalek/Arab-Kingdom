using UnityEngine;
namespace ArabKingdom
{
    // Downloaded CC0 clips only. No tone synthesis or account-level setting writes.
    public sealed class KingdomAudio : MonoBehaviour
    {
        const string MuteKey="arab-kingdom.unity.prototype.audio-muted.v1";
        AudioSource source;
        AudioClip click,swap,land,reward,hit;
        float nextImpact;
        public bool Muted { get; private set; }
        void Awake()
        {
            source=gameObject.AddComponent<AudioSource>();source.playOnAwake=false;source.spatialBlend=0;
            if(FindObjectOfType<AudioListener>()==null)gameObject.AddComponent<AudioListener>();
            click=Resources.Load<AudioClip>("Audio/click");swap=Resources.Load<AudioClip>("Audio/swap");
            land=Resources.Load<AudioClip>("Audio/land");reward=Resources.Load<AudioClip>("Audio/reward");hit=Resources.Load<AudioClip>("Audio/hammer");
            Muted=PlayerPrefs.GetInt(MuteKey,0)==1;source.mute=Muted;
        }
        public void Toggle()
        {
            Muted=!Muted;source.mute=Muted;source.Stop();
            PlayerPrefs.SetInt(MuteKey,Muted?1:0);PlayerPrefs.Save();
        }
        void Play(AudioClip clip,float volume){if(!Muted && clip!=null)source.PlayOneShot(clip,volume);}
        public void Click(){Play(click,.35f);}
        public void Swap(){Play(swap,.45f);}
        public void Clear(bool boosted)
        {
            // Concurrent cascades may finish in the same frame. Limit impact bursts, not simulation.
            if(Time.unscaledTime<nextImpact)return;nextImpact=Time.unscaledTime+.07f;Play(boosted?hit:land,boosted ? .45f : .3f);
        }
        public void Land(){Play(land,.22f);}
        public void Result(bool won){Play(won?reward:click,won ? .55f : .25f);}
        public void StopAll(){source.Stop();nextImpact=0;}
        void OnApplicationPause(bool paused){if(paused)StopAll();}
    }
}

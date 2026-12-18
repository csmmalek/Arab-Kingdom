using UnityEngine;
namespace ArabKingdom
{
    // Downloaded CC0 clips only. No tone synthesis or account-level setting writes.
    public sealed class KingdomAudio : MonoBehaviour
    {
        const string MuteKey="arab-kingdom.unity.prototype.audio-muted.v1";
        const int VoiceLimit=8;
        readonly AudioSource[] voices=new AudioSource[VoiceLimit];
        readonly float[] started=new float[VoiceLimit];
        bool paused,focused=true;
        AudioClip click,swap,land,reward,hit;
        float nextImpact;
        public bool Muted { get; private set; }
        void Awake()
        {
            for(int i=0;i<VoiceLimit;i++)
            {
                voices[i]=gameObject.AddComponent<AudioSource>();voices[i].playOnAwake=false;voices[i].spatialBlend=0;
            }
            if(FindObjectOfType<AudioListener>()==null)gameObject.AddComponent<AudioListener>();
            click=Resources.Load<AudioClip>("Audio/click");swap=Resources.Load<AudioClip>("Audio/swap");
            land=Resources.Load<AudioClip>("Audio/land");reward=Resources.Load<AudioClip>("Audio/reward");hit=Resources.Load<AudioClip>("Audio/hammer");
            Muted=PlayerPrefs.GetInt(MuteKey,0)==1;foreach(var voice in voices)voice.mute=Muted;
        }
        public void Toggle()
        {
            Muted=!Muted;foreach(var voice in voices)voice.mute=Muted;StopAll();
            PlayerPrefs.SetInt(MuteKey,Muted?1:0);PlayerPrefs.Save();
        }
        void Play(AudioClip clip,float volume,bool priority=false)
        {
            if(Muted||paused||!focused||clip==null)return;
            int slot=-1,oldest=0;
            for(int i=0;i<VoiceLimit;i++)
            {
                if(!voices[i].isPlaying && slot<0)slot=i;
                if(started[i]<started[oldest])oldest=i;
            }
            if(slot<0){if(!priority)return;slot=oldest;voices[slot].Stop();}
            voices[slot].clip=clip;voices[slot].volume=volume;started[slot]=Time.unscaledTime;voices[slot].Play();
        }
        public void Click(){Play(click,.35f);}
        public void Swap(){Play(swap,.45f);}
        public void Clear(bool boosted)
        {
            // Concurrent cascades may finish in the same frame. Limit impact bursts, not simulation.
            if(Time.unscaledTime<nextImpact)return;nextImpact=Time.unscaledTime+.07f;Play(boosted?hit:land,boosted ? .45f : .3f);
        }
        public void Land(){Play(land,.22f);}
        public void Result(bool won){Play(won?reward:click,won ? .55f : .25f,true);}
        public void StopAll(){foreach(var voice in voices)if(voice!=null)voice.Stop();nextImpact=0;}
        void OnApplicationPause(bool value){paused=value;if(paused)StopAll();}
        void OnApplicationFocus(bool value){focused=value;if(!focused)StopAll();}
    }
}

using System;
using System.Collections;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.UI;

namespace ArabKingdom
{
    public sealed class KingdomApp : MonoBehaviour
    {
        Canvas canvas; RectTransform root, boardRoot; MatchBoard model;
        KingdomAudio audioCues; TransientImagePool transient;
        readonly Image[,] tiles=new Image[8,8];
        readonly Image[,] iceTiles=new Image[8,8];
        readonly Text[,] iceLabels=new Text[8,8];
        readonly Sprite[] powerArt=new Sprite[6];
        readonly Sprite[] toolArt=new Sprite[3];
        MatchBoard.Tool selectedTool;
        Text toolHint,hammerCount,tntCount;Button hammerButton,tntButton;
        readonly System.Collections.Generic.List<Sprite> generatedSprites=new System.Collections.Generic.List<Sprite>();
        readonly Color[] colors={new Color(1,.72f,.16f),new Color(.2f,.55f,.98f),new Color(.2f,.8f,.45f),new Color(.94f,.22f,.29f),new Color(.66f,.36f,.95f)};
        Text status; Sprite[] pieces; int generation; int playingLevel; bool resultShown;
        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
        static void StartApp()
        {
            if(FindObjectOfType<KingdomApp>()!=null)return;
            new GameObject("Arab Kingdom — Unity").AddComponent<KingdomApp>();
        }
        void Awake()
        {
            Application.targetFrameRate=60;
            if(FindObjectOfType<EventSystem>()==null)new GameObject("Input",typeof(EventSystem),typeof(StandaloneInputModule));
            var go=new GameObject("Canvas",typeof(Canvas),typeof(CanvasScaler),typeof(GraphicRaycaster));
            canvas=go.GetComponent<Canvas>();canvas.renderMode=RenderMode.ScreenSpaceOverlay;
            var scaler=go.GetComponent<CanvasScaler>();scaler.uiScaleMode=CanvasScaler.ScaleMode.ScaleWithScreenSize;scaler.referenceResolution=new Vector2(430,932);scaler.matchWidthOrHeight=0;
            var safe=new GameObject("Safe area",typeof(RectTransform),typeof(SafeAreaView));safe.transform.SetParent(go.transform,false);
            var content=new GameObject("Content",typeof(RectTransform));content.transform.SetParent(safe.transform,false);root=content.GetComponent<RectTransform>();
            safe.GetComponent<SafeAreaView>().Initialize(root);
            transient=new TransientImagePool(go.transform);
            audioCues=gameObject.AddComponent<KingdomAudio>();
            var names=new[]{"lion","crown","diamond","hexagon","pearl"};pieces=new Sprite[5];
            for(int i=0;i<5;i++)pieces[i]=LoadSprite(VisualCatalog.GemAsset(i))??LoadSprite("Pieces/"+names[i]);
            for(int i=1;i<powerArt.Length;i++)powerArt[i]=LoadSprite(VisualCatalog.PowerAsset((MatchBoard.Power)i));
            for(int i=1;i<toolArt.Length;i++)toolArt[i]=LoadSprite(VisualCatalog.ToolAsset((MatchBoard.Tool)i));
            Home();
        }
        GameObject Box(string name,Transform parent,Color color,Vector2 pos,Vector2 size)
        {
            var g=new GameObject(name,typeof(RectTransform),typeof(Image));g.transform.SetParent(parent,false);var r=g.GetComponent<RectTransform>();r.anchorMin=r.anchorMax=new Vector2(.5f,.5f);r.sizeDelta=size;r.anchoredPosition=pos;g.GetComponent<Image>().color=color;return g;
        }
        Text Label(string text,Transform parent,Vector2 pos,Vector2 size,int font=28)
        {
            var g=new GameObject("Text",typeof(RectTransform),typeof(Text));g.transform.SetParent(parent,false);var r=g.GetComponent<RectTransform>();r.anchorMin=r.anchorMax=new Vector2(.5f,.5f);r.sizeDelta=size;r.anchoredPosition=pos;
            var t=g.GetComponent<Text>();t.font=Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");t.fontSize=font;t.alignment=TextAnchor.MiddleCenter;t.color=Color.white;t.text=text;return t;
        }
        void Button(string text,Vector2 pos,Action action)
        {
            var g=Box(text,root,new Color(.13f,.6f,.47f),pos,new Vector2(300,68));Label(text,g.transform,Vector2.zero,new Vector2(290,60));g.AddComponent<Button>().onClick.AddListener(()=>{action();audioCues.Click();});
        }
        void Clear()
        {
            generation++;StopAllCoroutines();transient.ReleaseAll();audioCues.StopAll();foreach(Transform child in root){child.gameObject.SetActive(false);Destroy(child.gameObject);}
            Box("Background",root,new Color(.035f,.09f,.19f),Vector2.zero,new Vector2(2000,4000));
            var mute=Box("Sound toggle",root,new Color(.12f,.24f,.34f),new Vector2(150,370),new Vector2(110,40));
            var muteLabel=Label(audioCues.Muted?"SOUND OFF":"SOUND ON",mute.transform,Vector2.zero,new Vector2(108,38),16);
            mute.AddComponent<Button>().onClick.AddListener(()=>{audioCues.Toggle();muteLabel.text=audioCues.Muted?"SOUND OFF":"SOUND ON";});
        }
        void Home()
        {
            Clear();Label("ARAB KINGDOM",root,new Vector2(0,240),new Vector2(400,80),36);
            Label("UNITY REBUILD · LOCAL PROTOTYPE",root,new Vector2(0,170),new Vector2(410,50),17);
            Label("New board. Independent simulation.\nYour existing account is untouched.",root,new Vector2(0,55),new Vector2(390,100),22);
            Button("PLAY LEVEL "+LocalCampaign.CurrentLevel,new Vector2(0,-80),Play);
            Label("Cloud, restoration and boosters: pending migration",root,new Vector2(0,-230),new Vector2(390,90),18);
        }
        void Play()
        {
            Clear();selectedTool=MatchBoard.Tool.None;resultShown=false;playingLevel=LocalCampaign.CurrentLevel;
            var level=LevelCatalog.Get(playingLevel);
            model=level.CreateBoard();
            status=Label("",root,new Vector2(0,300),new Vector2(410,110),22);
            var panel=Box("Board",root,new Color(.08f,.2f,.32f),Vector2.zero,new Vector2(408,408));boardRoot=panel.GetComponent<RectTransform>();panel.AddComponent<RectMask2D>();
            for(int y=0;y<8;y++)for(int x=0;x<8;x++)
            {
                var frozen=Box("Ice",boardRoot,Color.clear,CellPosition(x,y),new Vector2(48,48));
                iceTiles[x,y]=frozen.GetComponent<Image>();iceTiles[x,y].raycastTarget=false;
                iceLabels[x,y]=Label("",frozen.transform,new Vector2(15,-15),new Vector2(17,17),12);
                iceLabels[x,y].raycastTarget=false;
            }
            for(int y=0;y<8;y++)for(int x=0;x<8;x++)
            {
                var g=Box("Cell "+x+","+y,boardRoot,Color.white,new Vector2((x-3.5f)*49,(y-3.5f)*49),new Vector2(44,44));tiles[x,y]=g.GetComponent<Image>();
                var input=g.AddComponent<TileGesture>();input.App=this;input.X=x;input.Y=y;
            }
            toolHint=Label("",root,new Vector2(0,-225),new Vector2(410,30),14);
            MakeToolButton(MatchBoard.Tool.Hammer,new Vector2(-85,-275),out hammerButton,out hammerCount);
            MakeToolButton(MatchBoard.Tool.Tnt,new Vector2(85,-275),out tntButton,out tntCount);
            Button("HOME",new Vector2(0,-350),Home);Refresh();
        }
        void Refresh()
        {
            status.text="LEVEL "+playingLevel+"   MOVES "+model.Moves+"\n"+(model.TargetKind<0?"ANY PIECES":VisualCatalog.GemLabel(model.TargetKind))+"  "+Mathf.Min(model.GoalCollected,model.Target)+" / "+model.Target+"\nICE LAYERS LEFT  "+model.IceRemaining;
            for(int y=0;y<8;y++)for(int x=0;x<8;x++)if(!model.Locked(x)){Paint(x,y);PaintIce(x,y,model.IceAt(x,y));}
            RefreshTools();
        }
        void MakeToolButton(MatchBoard.Tool tool,Vector2 position,out Button button,out Text count)
        {
            var panel=Box(tool.ToString(),root,new Color(.12f,.27f,.38f),position,new Vector2(150,54));
            var icon=Box("Icon",panel.transform,Color.white,new Vector2(-46,0),new Vector2(46,46)).GetComponent<Image>();
            icon.sprite=toolArt[(int)tool];icon.preserveAspect=true;icon.raycastTarget=false;
            count=Label("",panel.transform,new Vector2(24,0),new Vector2(96,48),18);count.raycastTarget=false;
            button=panel.AddComponent<Button>();button.onClick.AddListener(()=>{selectedTool=selectedTool==tool?MatchBoard.Tool.None:tool;audioCues.Click();RefreshTools();});
        }
        void RefreshTools()
        {
            hammerCount.text="HAMMER ×"+model.HammerCharges;tntCount.text="TNT ×"+model.TntCharges;
            hammerButton.interactable=model.AcceptingInput&&model.HammerCharges>0;
            tntButton.interactable=model.AcceptingInput&&model.TntCharges>0;
            toolHint.text=selectedTool==MatchBoard.Tool.None?"Swipe gems · Tap a booster · Training tools below":selectedTool+": tap target · tap tool again to cancel";
            hammerButton.GetComponent<Image>().color=selectedTool==MatchBoard.Tool.Hammer?new Color(.6f,.4f,.1f):new Color(.12f,.27f,.38f);
            tntButton.GetComponent<Image>().color=selectedTool==MatchBoard.Tool.Tnt?new Color(.6f,.4f,.1f):new Color(.12f,.27f,.38f);
        }
        void PaintIce(int x,int y,int hp)
        {
            iceTiles[x,y].color=hp==0?new Color(.12f,.26f,.36f,.45f):hp==1?new Color(.3f,.75f,.95f,.8f):new Color(.78f,.94f,1,1);
            iceLabels[x,y].text=hp>0?hp.ToString():"";
        }
        void Paint(int x,int y){SetKind(tiles[x,y],model[x,y],model.PowerAt(x,y));}
        public bool CanStartGesture(int x) => model!=null && !model.Locked(x) && model.AcceptingInput;
        public void Swipe(int x,int y,Vector2 delta)
        {
            delta/=Mathf.Max(.01f,canvas.scaleFactor*root.localScale.x);
            if(selectedTool!=MatchBoard.Tool.None)
            {
                if(delta.magnitude>=18)return; // Targeting is a tap, never a dragged tool strike.
                if(model.TryUseTool(selectedTool,x,y,out var strike))
                {
                    selectedTool=MatchBoard.Tool.None;StartCoroutine(Present(strike,generation));Refresh();
                }
                else toolHint.text="Target busy or unavailable · choose another cell or cancel";
                return;
            }
            if(delta.magnitude<18)
            {
                if(model.TrySwap(x,y,x,y,out var tapped)){StartCoroutine(Present(tapped,generation));Refresh();}
                return;
            }
            int dx=0,dy=0;if(Mathf.Abs(delta.x)>Mathf.Abs(delta.y))dx=delta.x>0?1:-1;else dy=delta.y>0?1:-1;
            if(model.TrySwap(x,y,x+dx,y+dy,out var turn)){StartCoroutine(Present(turn,generation));Refresh();}
        }
        void ShowResultIfReady()
        {
            if(resultShown || model.HasActiveTurns)return;
            bool won=model.State==MatchBoard.RoundState.Won;
            if(!won && model.State!=MatchBoard.RoundState.Lost)return;
            resultShown=true;
            if(won)LocalCampaign.Complete(playingLevel);
            audioCues.Result(won);
            var overlay=Box("Round result",root,new Color(.02f,.06f,.12f,.97f),Vector2.zero,new Vector2(420,520));
            Label(won?"LEVEL COMPLETE":"OUT OF MOVES",overlay.transform,new Vector2(0,155),new Vector2(390,60),30);
            Label("GOAL "+model.GoalCollected+" / "+model.Target+"\nICE LEFT "+model.IceRemaining,overlay.transform,new Vector2(0,65),new Vector2(390,60),24);
            // Reparent buttons so the result modal blocks background board input.
            Button(won?(playingLevel==LevelCatalog.Count?"REPLAY FINAL LEVEL":"NEXT LEVEL"):"TRY AGAIN",new Vector2(0,-50),Play);
            root.GetChild(root.childCount-1).SetParent(overlay.transform,false);
            Button("HOME",new Vector2(0,-145),Home);
            root.GetChild(root.childCount-1).SetParent(overlay.transform,false);
        }
        static Vector2 CellPosition(int x,int y) => new Vector2((x-3.5f)*49,(y-3.5f)*49);
        Sprite LoadSprite(string path)
        {
            var imported=Resources.Load<Sprite>(path);if(imported!=null)return imported;
            var texture=Resources.Load<Texture2D>(path);if(texture==null)return null;
            var created=Sprite.Create(texture,new Rect(0,0,texture.width,texture.height),new Vector2(.5f,.5f),100);
            generatedSprites.Add(created);return created;
        }
        void SetKind(Image image,int kind,MatchBoard.Power power=MatchBoard.Power.None)
        {
            bool illustrated=power!=MatchBoard.Power.None && powerArt[(int)power]!=null;
            image.sprite=illustrated?powerArt[(int)power]:pieces[kind];image.preserveAspect=true;
            image.color=image.sprite!=null?Color.white:colors[kind];
            var badge=image.GetComponentInChildren<Text>(true);
            if(badge==null && power!=MatchBoard.Power.None)
            {
                badge=Label("",image.transform,new Vector2(0,-10),new Vector2(36,22),20);
                badge.raycastTarget=false;badge.color=new Color(.9f,.12f,.4f);badge.fontStyle=FontStyle.Bold;
            }
            if(badge!=null)badge.text=illustrated?"":power==MatchBoard.Power.RowRocket?"H":power==MatchBoard.Power.ColumnRocket?"V":power==MatchBoard.Power.Bomb?"B":power==MatchBoard.Power.ColorBall?"L":power==MatchBoard.Power.Propeller?"P":"";
        }
        IEnumerator Present(MatchBoard.Turn turn,int version)
        {
            if(turn.UsedTool!=MatchBoard.Tool.None)
            {
                Vector2 target=CellPosition(turn.AX,turn.AY);
                var toolImage=transient.Rent(boardRoot,"Tool strike",target+Vector2.up*70,Vector2.one*88,Color.white);
                toolImage.sprite=toolArt[(int)turn.UsedTool];toolImage.preserveAspect=true;
                float approach=0;
                while(approach<.22f)
                {
                    approach+=Time.unscaledDeltaTime;float t=Mathf.Clamp01(approach/.22f);
                    toolImage.rectTransform.anchoredPosition=Vector2.Lerp(target+Vector2.up*70,target,t*t);
                    toolImage.rectTransform.localRotation=Quaternion.Euler(0,0,turn.UsedTool==MatchBoard.Tool.Hammer?Mathf.Lerp(-65,15,t):-12*(1-t));
                    yield return null;
                }
                transient.Return(toolImage);
            }
            else audioCues.Swap();
            // Only this transaction's images are changed. Other column animations remain independent.
            var first=tiles[turn.AX,turn.AY].rectTransform;
            var second=tiles[turn.BX,turn.BY].rectTransform;
            Vector2 from=CellPosition(turn.AX,turn.AY),to=CellPosition(turn.BX,turn.BY);
            float time=0,swapDuration=turn.UsedTool==MatchBoard.Tool.None ? .12f : 0;
            while(time<swapDuration)
            {
                time+=Time.unscaledDeltaTime;float t=Mathf.SmoothStep(0,1,time/swapDuration);
                first.anchoredPosition=Vector2.Lerp(from,to,t);second.anchoredPosition=Vector2.Lerp(to,from,t);yield return null;
            }
            first.anchoredPosition=from;second.anchoredPosition=to;
            foreach(var step in turn.Steps)
            {
                foreach(int x in turn.Columns)for(int y=0;y<8;y++){SetKind(tiles[x,y],step.Before[x,y],step.PowersBefore[x,y]);PaintIce(x,y,step.IceBefore[x,y]);tiles[x,y].gameObject.SetActive(true);}
                audioCues.Clear(step.Effects.Count>0||turn.UsedTool!=MatchBoard.Tool.None);
                var beams=new System.Collections.Generic.List<Image>();
                var flights=new System.Collections.Generic.Dictionary<Image,Vector2[]>();
                foreach(var effect in step.Effects)
                {
                    bool horizontal=effect.Power==MatchBoard.Power.RowRocket;
                    bool rocket=horizontal||effect.Power==MatchBoard.Power.ColumnRocket;
                    Vector2 position=CellPosition(effect.Cell%8,effect.Cell/8),size;
                    if(rocket){position=horizontal?new Vector2(0,position.y):new Vector2(position.x,0);size=horizontal?new Vector2(396,8):new Vector2(8,396);}
                    else if(effect.Power==MatchBoard.Power.Bomb)size=Vector2.one*(effect.Radius*2+1)*49;
                    else if(effect.Power==MatchBoard.Power.ColorBall){position=Vector2.zero;size=Vector2.one*396;}
                    else size=Vector2.one*20;
                    Color tint=rocket?new Color(1,.83f,.25f,.8f):effect.Power==MatchBoard.Power.Bomb?new Color(1,.35f,.15f,.35f):new Color(.65f,.3f,1,.3f);
                    var beam=transient.Rent(boardRoot,"Booster effect",position,size,tint);beams.Add(beam);
                    if(effect.Power==MatchBoard.Power.Propeller){beam.sprite=powerArt[(int)effect.Power];beam.preserveAspect=true;beam.color=Color.white;beam.rectTransform.sizeDelta=Vector2.one*42;}
                    if(effect.Power==MatchBoard.Power.Propeller && effect.Target>=0)flights[beam]=new[]{position,CellPosition(effect.Target%8,effect.Target/8)};
                }
                var sparks=new System.Collections.Generic.Dictionary<Image,Vector2[]>();int bursts=0;
                foreach(int p in step.Removed)
                {
                    if(bursts++>=12)break;
                    Vector2 origin=CellPosition(p%8,p/8);
                    for(int i=0;i<3;i++)
                    {
                        float angle=(p*137+i*120)*Mathf.Deg2Rad;
                        var spark=transient.Rent(boardRoot,"Gem shard",origin,Vector2.one*12,Color.white);
                        spark.sprite=pieces[step.Before[p%8,p/8]];spark.preserveAspect=true;
                        sparks[spark]=new[]{origin,origin+new Vector2(Mathf.Cos(angle),Mathf.Sin(angle))*30};
                    }
                }
                time=0;
                while(time<.13f)
                {
                    time+=Time.unscaledDeltaTime;float t=Mathf.Clamp01(time/.13f);
                    foreach(var flight in flights){flight.Key.rectTransform.anchoredPosition=Vector2.Lerp(flight.Value[0],flight.Value[1],t);flight.Key.rectTransform.localRotation=Quaternion.Euler(0,0,-720*t);}
                    foreach(var spark in sparks)
                    {
                        spark.Key.rectTransform.anchoredPosition=Vector2.Lerp(spark.Value[0],spark.Value[1],t);
                        spark.Key.rectTransform.localRotation=Quaternion.Euler(0,0,120*t);
                        spark.Key.color=new Color(1,1,1,1-t);spark.Key.rectTransform.localScale=Vector3.one*(1-.7f*t);
                    }
                    foreach(int p in step.Created)tiles[p%8,p/8].rectTransform.localScale=Vector3.one*(1+.25f*Mathf.Sin(t*Mathf.PI));
                    foreach(int p in step.Removed)
                    {
                        var image=tiles[p%8,p/8];image.transform.localScale=Vector3.one*(1-t);
                        var color=image.color;color.a=1-t;image.color=color;
                    }
                    yield return null;
                }
                foreach(var beam in beams)transient.Return(beam);
                foreach(var spark in sparks)transient.Return(spark.Key);
                foreach(int x in turn.Columns)for(int y=0;y<8;y++)PaintIce(x,y,step.IceAfter[x,y]);
                foreach(int x in turn.Columns)for(int y=0;y<8;y++){tiles[x,y].gameObject.SetActive(false);tiles[x,y].transform.localScale=Vector3.one;}
                var moving=new System.Collections.Generic.List<Image>();
                foreach(var fall in step.Falls)
                {
                    var image=transient.Rent(boardRoot,"Falling piece",CellPosition(fall.X,fall.FromY),new Vector2(44,44),Color.white);
                    SetKind(image,fall.Kind,fall.Power);moving.Add(image);
                }
                time=0;
                while(time<.3f)
                {
                    time+=Time.unscaledDeltaTime;float t=Mathf.Clamp01(time/.3f);float ease=t*t;
                    for(int i=0;i<moving.Count;i++)
                    {
                        var fall=step.Falls[i];moving[i].rectTransform.anchoredPosition=Vector2.Lerp(CellPosition(fall.X,fall.FromY),CellPosition(fall.X,fall.ToY),ease);
                        float squash=Mathf.Sin(Mathf.Clamp01((t-.8f)/.2f)*Mathf.PI);
                        moving[i].rectTransform.localScale=new Vector3(1+.1f*squash,1-.1f*squash,1);
                    }
                    yield return null;
                }
                foreach(var image in moving)transient.Return(image);
                audioCues.Land();
                foreach(int x in turn.Columns)for(int y=0;y<8;y++){SetKind(tiles[x,y],step.After[x,y],step.PowersAfter[x,y]);tiles[x,y].gameObject.SetActive(true);}
            }
            if(version!=generation)yield break;
            model.Complete(turn);Refresh();
            if(!model.HasActiveTurns)
            {
                if(model.ReshuffleIfStuck())Refresh();
                ShowResultIfReady();
            }
        }

        void OnDestroy()
        {
            if(canvas!=null){transient?.ReleaseAll();Destroy(canvas.gameObject);}
            foreach(var sprite in generatedSprites)if(sprite!=null)Destroy(sprite);
        }

    }
    public sealed class TileGesture : MonoBehaviour,IPointerDownHandler,IPointerUpHandler
    {
        public KingdomApp App;public int X,Y;Vector2 start;bool armed;int pointer;
        public void OnPointerDown(PointerEventData data){if(armed)return;pointer=data.pointerId;start=data.position;armed=App.CanStartGesture(X);}
        public void OnPointerUp(PointerEventData data){if(!armed||pointer!=data.pointerId)return;armed=false;App.Swipe(X,Y,data.position-start);}
        void OnDisable(){armed=false;}
    }
}

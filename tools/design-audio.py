"""Original deterministic layered sound design, not field recordings.
Run: PYTHONPATH=.arena/audio-tools python3 tools/design-audio.py
Requires isolated numpy, not shipped with the game.
"""
import numpy as np
import wave, pathlib, json
SR=44100
OUT=pathlib.Path('assets/audio/designed'); OUT.mkdir(parents=True,exist_ok=True)
rng=np.random.default_rng(74031)
def timeline(seconds): return np.arange(int(SR*seconds))/SR
def noise(n, smooth=1):
    a=rng.normal(0,1,n)
    if smooth>1: a=np.convolve(a,np.ones(smooth)/smooth,mode='same')
    return a/(np.std(a)+1e-9)
def env(t,attack,decay): return (1-np.exp(-t/attack))*np.exp(-t/decay)
def tone(t,f,decay=.15,attack=.001):return np.sin(2*np.pi*f*t)*env(t,attack,decay)
def glass(t,weight=1):
    y=np.zeros(len(t))
    for k,f in enumerate([1380,2197,3481,4867,6779]):
        d=k*.007; u=np.maximum(0,t-d)
        y+=(t>=d)*tone(u,f*(.92+weight*.08),.035+k*.013)*(.20/(1+k*.4))
    return y+noise(len(t))*.08*env(t,.0007,.022)
def add(y,signal,when):
    i=int(when*SR);n=min(len(y)-i,len(signal))
    if n>0:y[i:i+n]+=signal[:n]
    return y
def stereo(y,width=.14):
    delay=int(SR*.0017);other=np.roll(y,delay);other[:delay]=0
    return np.stack((y*(1-width)+other*width,y*(1-width)+np.roll(other,17)*width),axis=1)
rows=[]
def save(name,y,peak=.78,loop=False):
    y=np.asarray(y,dtype=float)
    y-=np.mean(y)
    if not loop:
        a=min(int(.002*SR),len(y)); b=min(int(.035*SR),len(y)); y[:a]*=np.linspace(0,1,a);y[-b:]*=np.linspace(1,0,b)
    y=np.tanh(y*.8)
    y*=peak/max(np.max(np.abs(y)),1e-9)
    data=stereo(y) if not loop else np.stack((y,y),axis=1)
    with wave.open(str(OUT/(name+'.wav')),'wb') as f:
        f.setnchannels(2);f.setsampwidth(2);f.setframerate(SR);f.writeframes((data*32767).astype('<i2').tobytes())
    rows.append({'name':name,'seconds':round(len(y)/SR,3),'peak':round(float(np.max(np.abs(data))),4),'rms':round(float(np.sqrt(np.mean(data**2))),4),'loop':loop})
t=timeline(.13);save('click',tone(t,540,.025)*.5+tone(t,1460,.014)*.18+noise(len(t))*.08*env(t,.001,.009),.43)
t=timeline(.23);save('swap',noise(len(t),10)*env(t,.025,.06)*.23+np.sin(2*np.pi*(410*t-430*t*t))*env(t,.008,.07)*.16,.55)
t=timeline(.22);save('invalid',tone(t,170,.05)*.3+tone(np.maximum(0,t-.055),130,.05)*.2,.48)
t=timeline(.28);save('match',glass(t)+tone(t,820,.05)*.16,.60)
t=timeline(.56);y=glass(t)*.55+noise(len(t),2)*env(t,.001,.045)*.19
for j in range(7): add(y,glass(timeline(.16),1+j*.03)*.12,.035+j*.026)
save('crack',y,.73)
t=timeline(1.05);phase=2*np.pi*(62*t-20*t*t);y=np.sin(phase)*env(t,.001,.15)*.8+noise(len(t),80)*env(t,.001,.16)*.65+noise(len(t),5)*env(t,.0005,.07)*.40
for j in range(8):add(y,glass(timeline(.16))*.09,.07+j*.035)
save('blast',y,.88)
t=timeline(.84);y=noise(len(t),13)*env(t,.018,.19)*.3+noise(len(t),3)*env(t,.008,.1)*.09+np.sin(2*np.pi*(210*t-90*t*t))*env(t,.008,.08)*.12
save('rocket',y,.70)
t=timeline(.46);phase=2*np.pi*(33*t+44*t*t);y=(np.sin(phase)+.4*np.sin(phase*3))*.14*(1-np.exp(-t/.08))+noise(len(t),16)*.055*(1+np.sin(phase))
save('propeller-start',y,.53)
t=timeline(.8);phase=2*np.pi*40*t
# Integer cycles and periodic FFT noise ensure a seamless rotor loop.
f=np.fft.rfftfreq(len(t),1/SR);spec=np.fft.rfft(rng.normal(0,1,len(t)));spec*=np.exp(-(f/1900)**2);spec[f<100]=0
wind=np.fft.irfft(spec,n=len(t));wind/=np.std(wind)
y=(np.sin(phase)*.6+np.sin(phase*2)*.23+np.sin(phase*4)*.08)*.19+wind*.045*(.7+.3*np.sin(phase))
save('propeller-loop',y,.38,True)
t=timeline(.30);save('propeller-stop',noise(len(t),12)*env(t,.003,.045)*.25+tone(t,115,.07)*.25+glass(t)*.12,.57)
t=timeline(.5);electric=noise(len(t),2)*(.15+.85*np.sin(2*np.pi*43*t)**8)
y=electric*env(t,.015,.12)*.2+np.sin(2*np.pi*(570*t+430*t*t))*env(t,.015,.15)*.12
save('zap',y,.53)
t=timeline(.09);save('zap-tick',glass(t)*.3+noise(len(t),2)*env(t,.001,.012)*.16,.33)
t=timeline(.95);y=glass(t)*.4+noise(len(t),6)*env(t,.002,.08)*.17
for j,freq in enumerate([880,1108.73,1318.51,1760]): add(y,tone(timeline(.7),freq,.15)*.13,j*.035)
save('light-burst',y,.75)
t=timeline(.15);save('land',tone(t,125,.025)*.25+noise(len(t),22)*env(t,.001,.018)*.15,.42)
t=timeline(.64);y=np.zeros(len(t))
for j,freq in enumerate([659.25,987.77,1318.51]):add(y,tone(timeline(.5),freq,.16)*.2,j*.045)
save('create',y+glass(t)*.15,.65)
t=timeline(.48);save('combo',tone(t,659.25,.18)*.2+tone(t,987.77,.18)*.16+glass(t)*.15,.56)
t=timeline(2.8);y=np.zeros(len(t))
# Original bright orchestral/bell phrase, not a borrowed game jingle.
for when,freq,length,amp in [(0,523.25,.28,.17),(.15,659.25,.28,.16),(.30,783.99,.32,.17),(.50,1046.5,.65,.18),(.94,987.77,.22,.12),(1.13,1174.66,.25,.13),(1.40,1046.5,.9,.19)]:
 u=timeline(length);brass=(np.sin(2*np.pi*freq*u)+.28*np.sin(2*np.pi*freq*2*u)+.1*np.sin(2*np.pi*freq*3*u))*env(u,.016,length*.45);add(y,brass*amp,when)
for freq in [261.63,329.63,392,523.25]:add(y,tone(timeline(1.5),freq,.5,.035)*.08,1.4)
add(y,glass(timeline(.6))*.15,1.43)
save('win',y,.81)
t=timeline(1.1);save('lose',tone(t,329.63,.25,.02)*.2+tone(np.maximum(0,t-.18),261.63,.3,.02)*.15+tone(np.maximum(0,t-.38),220,.35,.02)*.12,.58)
t=timeline(.64);y=np.zeros(len(t))
for j,freq in enumerate([1046.5,1318.51,1567.98]):add(y,tone(timeline(.42),freq,.14)*.2,j*.08)
save('reward',y,.60)
t=timeline(.44);save('hammer',tone(t,96,.08)*.7+noise(len(t),18)*env(t,.0006,.038)*.35+glass(t)*.35,.79)
(OUT/'manifest.json').write_text(json.dumps({'sampleRate':SR,'channels':2,'design':'Original deterministic procedural sound design; not field recordings. Music remains the uploaded Winter season track.','sounds':rows},indent=2)+'\n')
print(json.dumps({'sounds':len(rows),'seconds':round(sum(r['seconds'] for r in rows),2)}))

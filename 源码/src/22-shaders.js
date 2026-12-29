const swellGL = `float swellHeight(vec2 p){
 return .036*sin(dot(p,vec2(.666,1.343))+tm*1.4)
  +.021*sin(dot(p,vec2(1.13,-.722))+tm*1.11)
  +.009*sin(dot(p,vec2(2.55,2.4))-tm*2.57)+.007*sin(dot(p,vec2(-2.91,4.579))-tm*2.46);
}`;
const worldVertex = (name = "pos") =>
  `void main(){${name}=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(${name},1.);}`;
const marine = `uniform float tm,nt,ev,am;varying vec3 w;
float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
float fb(vec2 p){return noise(p)*.54+noise(p*2.24)*.27+noise(p*4.89)*.13+noise(p*9.79)*.06;}
vec3 sunPos(){return ${sunGL("am", "ev")};}
// Both sides of the horizon converge to the same amount of marine haze.
vec3 seaHaze(vec3 ray){
 vec3 haze=mix(vec3(.544,.821,1.046),vec3(.923,.996,1.109),am);
 haze=mix(haze,vec3(1.217,.598,.329),ev);
 haze=mix(haze,vec3(.074,.139,.276),nt);
 float towards=pow(max(0.,dot(normalize(vec3(ray.x,.04,ray.z)),sunPos())),9.);
 return haze+towards*mix(vec3(.276,.162,.075),vec3(.053,.078,.169),nt);
}

`;
const shaders = [
  `
 varying vec3 pos;
 ${worldVertex()}`,
  `
 varying vec3 pos;
 uniform sampler2D normalTex;
 uniform vec2 spot;
 uniform float t,dark,amber,dropped;
 void main(){
  vec2 uv=pos.xz-vec2(-56.,-42.), c=texture2D(normalTex,uv*.43+t*.012).xy-.5;
  c+=.67*(texture2D(normalTex,uv*.951-t*.034).xy-.5);
  float mist=0.,glint=0.;
  for(int i=0;i<8;i++){
   float a=.785398*float(i);
   vec2 dp=uv-vec2(cos(a),sin(a))*1.47;
   float l=length(dp), rise=sin(l*44.-t*8.57)*.355+sin(l*91.-t*12.561)*.195;
   c+=rise*exp(-l*2.94)*normalize(dp+.0001);
   mist+=exp(-l*l*48.)*(1.+rise);
  }
  float radius=length(uv),passed=t-dropped;
  vec2 d=uv-spot;
  float crest=length(d)-1.298*passed;
  float wake=(1.-smoothstep(.0,.493,abs(crest)))*(1.-smoothstep(.13,2.4,passed))*step(0.,passed);
  c+=.971*normalize(d+vec2(.0001))*cos(crest*26.)*wake;
  vec3 n=normalize(vec3(c.x*.497,1.,c.y*.497)), v=normalize(cameraPosition-pos);
  float f=pow(1.-max(0.,dot(n,v)),3.);
  vec3 sky=mix(vec3(.43,.915,1.3),vec3(1.55,.734,.319),amber);
  vec3 pool=mix(vec3(.009,.185,.216),vec3(.021,.621,.581),.64+.33*c.x+.16*c.y);
  pool*=.24+.84*(1.-smoothstep(1.84,2.19,radius))*smoothstep(.5,.93,radius);
  vec3 light=reflect(-normalize(vec3(-.61,.56,-.7)),n);
  float caustic=abs(texture2D(normalTex,uv*.303+.071*c+t*.007).b-.44);
  vec3 outCol=pool*(1.+.57*(1.-smoothstep(.004,.065,caustic)))+sky*f+vec3(.78,1.,.94)*mist;
  outCol+=pow(max(.0,dot(light,v)),203.)*vec3(3.24,2.86,2.28);
  outCol*=mix(vec3(1.),vec3(.21,.49,.643),dark);
  outCol+=(.52+.55*cos(crest*26.))*wake*vec3(1.512,.811,.163);
  gl_FragColor=vec4(outCol,1.);
 }`,
  `
    void main(){vec4 p=modelViewMatrix*vec4(position,1.);
    gl_Position=projectionMatrix*p;gl_PointSize=clamp((17.+8.*sin(float(gl_VertexID)*3.4))/max(.1,-p.z),.93,8.);}`,
  `uniform float noon;void main(){
    float r=length(gl_PointCoord-.5)*2.;
    float sun=1.-smoothstep(.014,.303,length(gl_PointCoord-vec2(.38,.39)));
    gl_FragColor=vec4((vec3(1.01,1.39,1.572)+1.683*sun)*(1.-.53*noon),(.53+.45*sun)*(1.-smoothstep(.37,1.,r)));
   }`,
  `
   uniform float clock;
   attribute vec3 sleet;
   varying float k,lum;
   void main(){
    vec3 q=position;
    float cycle=clock*(.53+.624*sleet.y);
    q.y=mod(q.y-cycle,13.);
    q.x+=sin(cycle*.86+q.z*.5)*.62+sin(q.y+clock*.7)*.22;
    q.z+=sin(q.y*.91+sleet.z*11.)*.27;
    vec4 v=modelViewMatrix*vec4(q,1.);
    gl_Position=projectionMatrix*v;
    float d=-v.z, size=mix(.43,1.03,sleet.x)*39./max(d,.31);
    gl_PointSize=clamp(size,1.,12.);
    k=smoothstep(.34,1.55,d)*(1.-smoothstep(15.,37.,d))*min(size*.52,1.)*smoothstep(.01,.25,q.y);
    if(abs(q.x)<3.186&&abs(q.z+2.47)<2.52&&q.y<4.75)k=0.;
    lum=.573+.37*sin((clock+sleet.x*9.)*2.);
   }`,
  `
   varying float k,lum;
   uniform float dusk,dark;
   void main(){
    vec2 v=gl_PointCoord-.5;
    float a=1.-smoothstep(.071,.258,dot(v,v));
    vec3 c=mix(vec3(2.117,2.362,2.912),vec3(2.4,1.53,.946),dusk);
    gl_FragColor=vec4(mix(c,vec3(.498,.635,1.306),dark),a*lum*k);
   }`,
  `
      attribute float pulse;
      uniform float insectTime,moon,amber;
      varying float flicker;
      void main(){
        float a=insectTime*(.561+.14*sin(pulse))+pulse;
        vec3 p=position+vec3(.392*cos(1.752*a),.29*sin(a*2.441),.47*sin(1.519*a));
        vec4 v=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*v;
        float pulseLight=pow(.5+.5*sin(4.56*a+.66*sin(4.97*a)),4.);
        flicker=(moon+.3*amber)*(.129+.864*pulseLight)*(1.-smoothstep(9.,19.,-v.z))*smoothstep(.31,1.14,-v.z);
        gl_PointSize=clamp((.431+.829*flicker)*124.*projectionMatrix[1][1]/max(.001,-v.z),1.,46.);
      }
    `,
  `
      varying float flicker;
      void main(){
        vec2 d=gl_PointCoord*2.-1.;
        float q=dot(d,d), hot=exp(-q*103.), haze=.213*exp(-q*5.8);
        gl_FragColor=vec4(vec3(2.98,2.61,.459)*(hot+haze),flicker);
      }
    `,
  `
   varying vec3 pos;
   ${worldVertex()}`,
  `
   varying vec3 pos;uniform vec3 base;uniform float tm,noonNight,ev;
   ${hashGL}
   void main(){
    vec3 a=pos-base,dir=normalize(pos-cameraPosition), size=vec3(.314,.352,.314);
    vec3 b=(sign(dir)*size-a)/dir;
    float dt=min(min(b.x,b.y),b.z)/18., density=0., sampleShift=hash(gl_FragCoord.xy);
    for(int j=0;j<18;j++){
      vec3 p=a+dir*dt*(float(j)+sampleShift);
      float t=(p.y+.352)/.704, swirl=tm*1.49-t*7.7;
      vec2 center=vec2(.04*sin(swirl+t*4.)+.119*t*t,.036*cos(1.63*swirl+tm*.39));
      vec2 curl=vec2(.037*cos(swirl*1.6),.041*sin(swirl*1.23)), q=p.xz-center;
      q.x+=.018*sin(p.z*34.+swirl*2.+p.x*17.);
      float radius=.022+.06*t, d=length(q+curl)/radius,r=length(q-curl*1.04)/(.71*radius);
      float soft=exp(-d*d*.84)+.786*exp(-r*r);
      density+=soft*smoothstep(.0,.066,t)*(1.-smoothstep(.12,.92,t))*(.88+.27*cos(t*19.-tm*3.2))*dt;
    }
    vec3 vaporColor=mix(vec3(1.36,1.11,.872),vec3(1.98,.864,.31),ev);
    gl_FragColor=vec4(mix(vaporColor,vec3(1.07,.763,.584),noonNight),1.-exp(-density*1.81));
   }`,
  `varying vec3 w;${worldVertex("w")}`,
  `
${marine}
uniform highp sampler3D cloudVolume;
float vapor(vec3 p){return texture(cloudVolume,p*.015625).r;}
float cumulus(vec3 p){
 p.y*=1.22;
 float n=vapor(p*.744)*.58;
 n+=vapor(p*1.69)*.241;
 n+=vapor(p*3.82)*.115;
 n+=vapor(p*8.51)*.051;
 return n+vapor(p*18.64)*.028;
}
vec3 clouds(vec3 r,vec3 clearSky){
 if(r.y<-.016)return clearSky;
 vec3 sunDir=sunPos();
 float h=max(.01,r.y);
 vec3 ray=r;ray.y+=.061;
 vec3 eye=cameraPosition*vec3(.0073,.0033,.0073)+vec3(tm*.0132,0.,-tm*.0061);
 float len=(.69-eye.y)/ray.y, stepSize=min(.108,.686/(11.*ray.y));
 float jitter=${noiseGL()}, trans=1.;
 vec3 color=vec3(0.), light=mix(vec3(1.52,1.55,1.63),vec3(2.04,.981,.405),ev);
 vec3 shadow=mix(vec3(.385,.533,.805),vec3(.44,.143,.188),ev);
 light=mix(light,vec3(.114,.165,.335),nt);
 shadow=mix(shadow,vec3(.018,.029,.085),nt);
 float halo=pow(max(0.,dot(r,sunDir)),5.);
 for(int i=0;i<11;i++){
  vec3 p=eye+ray*(len+stepSize*(float(i)+.46+.452*(jitter-.5)));
  if(p.y>1.471||trans<.018)break;
  vec3 q=p*vec3(1.763,1.839,1.763)+vec3(.6,1.,-3.3);
  float d=cumulus(q)-.536-.174*abs(p.y-1.013)*2.4;
  if(d>0.){
    float above=vapor((q+.315*sunDir)*vec3(.744,.907,.744));
    float glow=clamp(.62+(vapor(q*vec3(.744,.907,.744))-above)*2.01+.776*(p.y-.832),.06,1.);
    float rho=1.-exp(-d*stepSize*54.);
    vec3 v=mix(shadow,light,glow);
    v+=light*halo*(.086+.21*glow);
    color+=v*trans*rho;
    trans*=1.-rho;
  }
 }
 return mix(clearSky,color+clearSky*trans,smoothstep(.005,.11,h)*.977);
}
void main(){
 vec3 r=normalize(w-cameraPosition);float h=clamp(r.y,0.,1.);
 vec3 top=mix(vec3(.046,.255,.671),vec3(.16,.42,.78),am);
 vec3 base=mix(vec3(.826,1.183,1.42),vec3(1.46,1.37,1.24),am);
 top=mix(top,vec3(.29,.139,.25),ev);base=mix(base,vec3(2.15,.713,.26),ev);
 top=mix(top,vec3(.009,.014,.069),nt);base=mix(base,vec3(.11,.24,.41),nt);
 vec3 col=mix(base,top,pow(smoothstep(-.092,.52,h),.402));
 col=clouds(r,col);
 float d=length(sunPos()-r);
 vec3 sunColor=mix(vec3(1.1,.8,.387),vec3(1.5,.55,.076),ev);
 sunColor=mix(sunColor,vec3(.37,.68,1.1),nt);
 col+=sunColor*(.15*exp(-d*3.)+1.8*exp(-d*17.)+.44*exp(-d*6.));
 float disc=1.-smoothstep(.0389,.0403,d);
 col+=vec3(3.6,2.8,1.69)*(1.-nt)*disc;
 if(nt>.001){
   float az=atan(r.x,r.z);
   vec2 arc=normalize(r.xz+vec2(.00001));
   // A closed azimuth keeps the polar light continuous across due north.
   float aurora=.385+.118*sin(az*4.+.12*tm)+.073*noise(arc*9.+.17*tm);
   float band=exp(-abs(h-aurora)*11.)*(.33+.66*noise(arc*124.+vec2(.0,.192*tm)));
   col+=nt*vec3(.027,.264,.245)*band;
   // Sample stars on a sphere. A planar projection stretches points into
   // horizontal streaks when looking along the east or west horizon.
   vec3 st=r*371.+.418, tile=floor(st),star=fract(st)-.5;
   float key=hash(tile.xy+tile.z*vec2(17.317,41.511)), seed=fract(key*141.771);
   float ps=min(.226,length(fwidth(r))*89.), radius=.193+seed*.141;
   float bloom=1.-smoothstep(.0,radius+ps,length(star)), twinkle=.92+.08*sin(1.918*tm+seed*38.);
   col+=mix(vec3(.718,.879,1.31),vec3(1.331,1.07,.721),seed)*nt*step(.9917,key)*bloom*twinkle*(1.317+1.94*seed)*smoothstep(.05,.12,d);
   if(d<.041){
     vec3 direction=sunPos(),right=normalize(cross(vec3(0.,1.,0.),direction));
     vec2 uv=vec2(dot(r,right),dot(r,cross(direction,right)))/.04;
     float limb=sqrt(max(0.,1.-dot(uv,uv))), maria=fb(uv*3.56+vec2(3.681,5.28));
     float pits=fb(uv*13.911+vec2(2.37,4.17));
     float lunar=(.813+limb*.288)*(.69+.33*smoothstep(.351,.617,maria)+.204*pits);
     col=mix(col,vec3(1.76,1.979,2.02)*lunar,disc*nt);
   }
 }
 col=mix(seaHaze(r),col,smoothstep(.0,.051,r.y));
 gl_FragColor=vec4(col,1.);
}`,
  `
 varying vec3 w;
 uniform float tm;

${swellGL}

 void main(){
  w=(modelMatrix*vec4(position,1.)).xyz;
  w.y+=swellHeight(w.xz)*(1.-smoothstep(32.,88.,distance(w.xz,cameraPosition.xz)));
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
 }`,
  `
${marine}
${swellGL}
${bearing}
uniform vec4 animal,wavefront[8];
float effervescence(vec2 p,vec2 textureXY){
 if(abs(p.x)>22.||abs(p.y+27.3)>17.)return 0.;
 float bubbles=0.;
 for(int i=0;i<8;i++){
    vec4 event=wavefront[i];
    float d=length(p-event.xy+textureXY*.362), wave=abs(d-event.z);
    float lip=1.-smoothstep(.035,.273+event.z*.082,wave);
    float turbulence=1.-smoothstep(event.z*.606,event.z+.46,d);
    bubbles=max(bubbles,event.w*(lip*.753+turbulence*.493));
 }
 return bubbles;
}

uniform sampler2D slopes,reflection,shallow;
uniform vec3 chart;
uniform mat4 reflectedView;
uniform vec4 mooring[4], courier,trail[16],footprints[7];
uniform float cruise, strength;
void main(){
 vec3 r=normalize(w-cameraPosition), sun=sunPos();
 float d=length(w-cameraPosition);
 vec2 uv=w.xz, atlas=(uv-chart.xy)*chart.z+.5;
 float bed=0.;
 if(max(abs(atlas.x-.5),abs(atlas.y-.5))<.5)bed=texture2D(shallow,atlas).r;
 float spit=smoothstep(.015,.455,bed);
 vec3 ridge=texture2D(slopes,uv*vec2(.074,.086)+tm*vec2(.004,-.0096)).xyz-.5;
 vec3 ripple=texture2D(slopes,mat2(.831,.557,-.557,.831)*uv*.198+tm*vec2(.012,.024)).xyz-.5;
 vec3 cap=texture2D(slopes,uv*.467+tm*vec2(-.017,.013)).xyz-.5;
 vec2 gradient=ridge.xy*.339+ripple.xy*.187+cap.xy*.118;
 float level=swellHeight(uv);
  // A moving displacement front, plus rings left in world space. A curved
  // wake persists behind the rudder when the launch changes heading.
  float vessel=0.,wash=0.,glowOnSea=0.;
  vec2 off=uv-courier.xy;
  float range=dot(off,off);
  if(range<40.){
    vec2 along=courier.zw, across=vec2(along.y,-along.x);
    float a=dot(off,along),b=dot(off,across),av=clamp(a/5.4+.49,0.,1.);
    float h=1.11*(.736+.437*sin(3.012*av)-.791*pow(av,5.)), ell=max(abs(a)-2.59,abs(b)-h*.889);
    vessel=1.-smoothstep(.01,1.038,ell);
    float edge=ell+.16*ridge.z+.09*ripple.z;
    wash+=(1.-smoothstep(.03,.161+.122*cruise,abs(edge)))*(.375+.821*cruise);
    float wing=abs(b)-1.276+.318*a, bow=smoothstep(-4.51,.061,a)*(1.-smoothstep(1.8,2.649,a));
    float tide=exp(-abs(wing)*2.742)*bow*cruise;
    gradient+=across*sign(b)*(tide*sin(16.33*wing+level*11.7)*.281);
    wash+=tide*max(.0,.773-2.5*abs(wing+ridge.z*.14));
    vec2 d=vec2(b-.82,a-1.47);
    glowOnSea=exp(-dot(d,d)*.947);
  }
  if(range<714.){
   for(int i=0;i<16;i++){
     vec4 record=trail[i];
     float age=tm-record.z;
     if(age<0.||age>1.96)continue;
     vec2 delta=uv-record.xy;
     float r=length(delta),wave=r-age*1.37-.249, sweep=(1.-smoothstep(.12,1.96,age))*record.w;
     float lip=exp(-abs(wave)*4.717);
     wash+=sweep*(lip*.523+exp(-r*r*.963)*.317);
     gradient+=delta/(.009+r)*cos(wave*15.)*.219*sweep*lip;
   }
  }
  if(d<12.){
    for(int i=0;i<7;i++){
      vec4 foot=footprints[i];
      float age=tm-foot.z;
      if(age<0.||age>1.689)continue;
      vec2 dp=uv-foot.xy;
      float r=length(dp), q=r-1.388*age, fade=foot.w*(1.-smoothstep(.041,1.689,age))*exp(-abs(q)*4.18);
      gradient+=dp/(r+.013)*sin(q*20.21)*fade*.424;
      wash+=fade*(.383+.25*cos(q*22.));
    }
  }

 vec2 slope=vec2(level-swellHeight(uv+vec2(.086,0.)),level-swellHeight(uv+vec2(0.,.086)))*11.62;
 vec3 normal=normalize(vec3(gradient.x+slope.x,1.,gradient.y+slope.y)), mirror=reflect(r,normal);
 float grazing=pow(1.-clamp(dot(-r,normal),.0,1.),3.81), shoal=fb(uv*.041+vec2(tm*.004,.0));
 float pool=smoothstep(.308,.76,shoal+ridge.b*.48+ripple.b*.16);
 vec3 deep=mix(vec3(.009,.109,.261),vec3(.009,.404,.486),pool);
 vec3 cyan=mix(vec3(.018,.433,.49),vec3(.061,.744,.612),pool), water=mix(deep,cyan,spit);
 float lightBlur=sin(uv.x*.89+uv.y*.34+tm*1.202)*.4+.6;
 water*=.906+.536*ridge.b+.262*ripple.b+.21*spit*lightBlur;
 float cells=abs(texture2D(slopes,uv*.161+gradient*.08+vec2(.0,.015*tm)).b-.45);
 float veins=1.-smoothstep(.004,.044,cells);
 water+=vec3(.23,.57,.49)*spit*(veins*.33+.21*ridge.b);
 water=mix(water,water*vec3(.82,.613,.736)+vec3(.086,.037,.069),ev);
 water=mix(water,water*vec3(.095,.156,.251)+vec3(.006,.016,.059),nt);
 vec3 sky=mix(vec3(.396,.69,.953),vec3(1.53,.513,.23),ev);
 sky=mix(sky,vec3(.041,.096,.228),nt);
 vec4 reflected=reflectedView*vec4(w.x,-3.3,w.z,1.);
 vec2 rp=reflected.xy/max(.001,reflected.w)*.5+.5;
 vec2 bump=vec2(normal.x,normal.z)*mix(.137,.044,smoothstep(2.,82.,d));
 vec3 refl=texture2D(reflection,clamp(rp+bump,.003,.997)).rgb;
 float inBounds=smoothstep(.0,.061,min(min(rp.x,rp.y),min(1.-rp.x,1.-rp.y)));
 vec3 spec=mix(sky,refl*(.873+ridge.b*.12),strength*inBounds), col=mix(water,spec,.063+grazing*.655);
 float sunTrack=dot(normalize(r.xz+.00005),normalize(sun.xz));
 vec3 sunColor=mix(vec3(1.26,1.33,1.45),vec3(1.81,.632,.161),ev);
 sunColor=mix(sunColor,vec3(.32,.834,1.53),nt);
 float glint=max(0.,dot(sun,mirror)), flash=pow(glint,151.)*1.27+pow(glint,684.)*5.23;
 float sheen=pow(max(0.,sunTrack),27.)*(.118+ev*.231)*smoothstep(.08,.811,grazing);
 float crest=.53*ridge.b+.39*ripple.b+.24*cap.b;
 flash+=smoothstep(.208,.317,crest)*(.273+.71*max(0.,sunTrack))*(1.+2.6*grazing);
 col+=sunColor*(flash+sheen);
 if(nt>.001){
    vec3 delta=lantern-w, toOptic=normalize(delta);
    float aligned=abs(dot(opticAxis(tm),toOptic)), beaconTrack=pow(max(0.,dot(mirror,toOptic)),179.);
    float glow=pow(max(0.,dot(normalize(toOptic.xz),normalize(r.xz+vec2(.0001)))),151.);
    float flicker=glow*max(0.,crest+.096)*2.83;
    col+=vec3(1.28,.719,.219)*(beaconTrack*2.09+flicker)*(.279+1.42*pow(aligned,23.))*nt*(1.-smoothstep(19.,81.,length(delta)));
 }
 // Moving waterline along the four hulls. Normalize in each boat's frame,
 // preserving the shape when a small sail passes in front of a large one.
 if(abs(uv.x)<18.&&uv.y< -13.&&uv.y> -39.){
   for(int i=0;i<4;i++){
     vec4 k=mooring[i];
     vec2 offset=uv-k.xy, local=vec2(dot(offset,k.zw),dot(offset,vec2(-k.w,k.z)));
     float q=length(local*vec2(.813,1.98)), r=q+.04*ridge.b+.015*sin(17.*q-tm*3.5);
     float wave=(1.-smoothstep(.0,.063,abs(r-.682)))*.65+.31*(1.-smoothstep(.0,.095,abs(r-.887)));
     col*=1.-.453*(1.-smoothstep(.467,1.126,q));
     col+=mix(vec3(.676,.9,.89),vec3(.134,.323,.431),nt)*wave*clamp(.363+1.92*cap.b+.51*ripple.b,0.,1.);
   }
 }
 if(abs(uv.x)<22.&&abs(uv.y+27.3)<17.){
   vec2 axis=vec2(cos(animal.z),sin(animal.z)), az=uv-animal.xy+gradient*.354;
   float depth=max(.0,-animal.w);
   float below=1.-smoothstep(.473,1.13,length(vec2(dot(az,axis)*.197,dot(az,vec2(-axis.y,axis.x))*.716)));
   float froth=effervescence(uv,ridge.xy+ripple.zx);
   col*=1.-below*(.637-.342*smoothstep(.0,1.79,animal.w));
   col+=vec3(.013,.077,.089)*below*depth*(1.-nt);
   float laceRing=clamp(froth*(.633+2.81*cap.b+.86*ripple.b+.597*veins),0.,1.);
   vec3 bath=mix(vec3(1.43,1.753,1.805),vec3(.175,.421,.498),nt);
   col=mix(col,bath,laceRing);
 }
 float lapping=bed+.079*ridge.b+.037*ripple.b+.022*sin(tm*1.71+uv.x*1.13+uv.y*.57);
 float front=smoothstep(.405,.476,lapping);
 float fringe=smoothstep(.351,.408,lapping)*(1.-smoothstep(.403,.443,lapping));
 float runner=abs(.307+.036*sin(tm*1.15+.37*uv.y+.48*uv.x)+.044*ridge.b-lapping);
 float bubbles=texture2D(slopes,uv*.937+gradient*.11+vec2(-.0042,.016)*tm).b;
 float broken=(1.-smoothstep(.001,.042,runner))*smoothstep(.19,.84,bubbles+ridge.b+.15)*.78;
 float lace=veins*smoothstep(.13,.44,bed)*smoothstep(.28,.72,bubbles+.51*ripple.b);
 float foam=front*(.79+.31*cap.b)+fringe*clamp((cap.b+.66*ridge.b+.24)*2.02,0.,.84)+broken+.49*lace;

  col*=1.-.611*vessel;
  col+=nt*vec3(.92,.354,.066)*glowOnSea*clamp(.396+ridge.z*2.+ripple.z*.694,0.,1.);
  foam+=wash*clamp(.614+1.179*ridge.z+1.607*cap.z+1.02*ripple.z,.08,1.161);

 col=mix(col,mix(vec3(1.21,1.37,1.24),vec3(.131,.29,.496),nt),clamp(foam,0.,1.));
 col=mix(col,seaHaze(r),smoothstep(72.,235.,d));
 gl_FragColor=vec4(col,1.);
}`,
  `
 attribute vec3 variation;uniform float tm,amount;varying vec3 tint;varying float power;
 void main(){
 vec3 p=position;
 float tail=clamp((p.x+.76)/6.1,0.,1.);
 p.y+=1.43*tail*tail*sin(tm*1.81-tail*4.8);
 p.z+=tail*.44*cos(tm*1.34-tail*2.);
 float a=variation.x*6.283,ph=variation.y*6.283, lift=pow(variation.z,15.);
 float shimmer=sin(a+tm*2.61+position.x*.8);
 p+=vec3(cos(a+tm*.19),.69*sin(a+tm*.51),sin(ph+tm*.51))*(.016+lift*1.32);
 vec4 v=modelViewMatrix*vec4(p,1.);
 gl_Position=projectionMatrix*v;
 gl_PointSize=clamp((1.+5.*pow(variation.x,4.))*(.65+.35*shimmer)*52./(-v.z),1.21,14.);
 tint=mix(vec3(.089,.51,.91),vec3(.35,1.12,.97),.48+.48*sin(p.x*1.63+tm*.86));
 if(variation.y>.955)tint=vec3(1.91,1.07,.33);
 if(p.y<-.38)tint=mix(tint,vec3(.84,1.21,1.49),.52);
 power=amount*(.34+.38*variation.z+.21*shimmer)*(1.-.54*lift);
 }`,
  `
 varying vec3 tint;varying float power;void main(){
 float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(tint,(1.-smoothstep(.0,1.,r))*power);
 }`,
  `
   attribute vec4 seed4;
   uniform float clock,phase,px;
   varying float air,opacity;
   void main(){
     float t=fract(seed4.x+clock*.752)*1.33, loop=fract(phase-t/15.7), a=loop*6.283185;
     vec2 axis=normalize(vec2(sin(a),.46*cos(a))), perpendicular=vec2(-axis.y,axis.x);
     float pulse=clamp((loop-.066)/.372,0.,1.), incline=sin(-.571*sin(6.283185*pulse));
     float center=-.89+3.044*sin(3.14159*pulse)+.17*sin(3.*a);
     float crossing=clamp(-center*incline/(.049+incline*incline),-4.15,4.41);
     float localHeight=center+incline*crossing;
     float energy=(1.-smoothstep(.4,1.113,localHeight))*clamp(.119+2.99*incline*incline,0.,1.);
     float radius=.36+.63*abs(sin(seed4.y)), height=seed4.z*(.448+energy*3.806), h=t*(height-4.905*t);
     vec2 crown=vec2(10.2*cos(a),-27.3-4.64*sin(a))+axis*crossing;
     vec2 spread=perpendicular*sin(seed4.y)*(radius+t*(1.07+seed4.w*2.94))
                    +axis*(cos(seed4.y)*(.822+1.4*t)-t*1.683);
     vec2 pt=crown+spread+vec2(.6*t*t,.0);
     vec4 p=modelViewMatrix*vec4(pt.x,-3.251+h,pt.y,1.);
     gl_Position=projectionMatrix*p;
     air=step(.783,seed4.w);
     float scale=mix(.011+.058*seed4.w,.112+t*.318,air);
     gl_PointSize=clamp(scale*projectionMatrix[1][1]*px/max(.041,-p.z),1.,73.);
     opacity=(1.-smoothstep(.71,1.24,t))*smoothstep(-.075,.021,h)*(.14+.86*energy)*mix(.836,.071,air);
     if(opacity<.004)gl_Position=vec4(2.,2.,2.,1.);
   }`,
  `
   uniform float dark,late;uniform sampler2D droplet;
   varying float air,opacity;
   void main(){
    float alpha=texture2D(droplet,gl_PointCoord).a*(1.-.44*air*length(gl_PointCoord-.5));
    vec3 splash=mix(vec3(1.58,1.896,2.15),vec3(2.01,1.218,.689),late);
    gl_FragColor=vec4(mix(splash,vec3(.313,.526,.669),dark),alpha*opacity);
   }`,
  `
    attribute float vane;
    uniform float clock;
    varying vec2 coord;
    varying float weight,seed;
    void main(){
      seed=vane;
      coord=uv-.5;
      #ifdef FIRE
        float t=fract(.714*clock+vane);
        vec3 offset=vec3(.185*sin(31.7*vane)+.048*sin(7.81*t+22.*vane),.413*t,.064*cos(vane*44.38));
        vec2 dim=vec2(.129,.328)*(1.0-.72*t);
      #else
        float t=fract(.349*clock+vane);
        vec3 offset=vec3(.016*cos(vane*33.1)+.045*t*sin(t*9.+.27*clock),.316*t,.013*cos(t*9.));
        vec2 dim=vec2(.098,.176)*(.61+t);
      #endif
      vec4 mv=modelViewMatrix*vec4(offset,1.);
      mv.xy+=dim*coord*length(modelMatrix[0].xyz);
      gl_Position=projectionMatrix*mv;
      weight=sin(3.14159*pow(t,.68));
    }
  `,
  `
   varying vec2 coord;
   varying float weight,seed;
   uniform float darkness,clock,strength;
   void main(){
    vec2 center=coord;
    center.x+=.073*sin(8.31*center.y+7.*seed+clock*2.);
    float a=clamp(1.-dot(center,center)*4.,0.,1.);
    #ifdef FIRE
      vec3 rgb=mix(vec3(4.8,.49,.034),vec3(4.,2.,.53),a*a);
      gl_FragColor=vec4(rgb,weight*strength*a*a*.893);
    #else
      gl_FragColor=vec4(mix(vec3(1.18,1.09,.95),vec3(.72,.601,.499),darkness),weight*a*a*strength*.139);
    #endif
   }
  `,
  `
  varying vec3 ray,localP,worldN,sunRay;
  uniform vec3 origin;
  void main(){
    vec4 p=modelMatrix*vec4(position,1.);
    ray=cameraPosition-p.xyz; sunRay=origin-p.xyz;
    localP=normalize(position); worldN=mat3(modelMatrix)*normal;
    gl_Position=projectionMatrix*viewMatrix*p;
  }
`,
  `
  uniform float id,clock,night;
  varying vec3 ray,localP,worldN,sunRay;
  float hash(vec3 v){
     v=fract(v*vec3(.1221,.11369,.13787));
     v+=dot(v,v.yxz+19.19);
     return fract((v.x+v.y)*v.z);
  }
  float n(vec3 p){
     vec3 i=floor(p),t=fract(p);t=t*t*(3.-2.*t);
     float a=mix(hash(i),hash(i+vec3(1.,0.,0.)),t.x);
     float b=mix(hash(i+vec3(0.,1.,0.)),hash(i+vec3(1.,1.,0.)),t.x);
     float c=mix(hash(i+vec3(0.,0.,1.)),hash(i+vec3(1.,0.,1.)),t.x);
     float d=mix(hash(i+vec3(0.,1.,1.)),hash(i+1.),t.x);
     return mix(mix(a,b,t.y),mix(c,d,t.y),t.z);
  }
  float cloud(vec3 p){
     return n(p)*.55+n(2.14*p+2.8)*.256+n(5.47*p+.8)*.141+n(12.87*p)*.053;
  }
  void main(){
     vec3 p=normalize(localP), N=normalize(worldN),V=normalize(ray),L=normalize(sunRay);
     float edge=pow(1.-max(dot(V,N),0.),2.);
     vec3 c=vec3(0.),haze=vec3(.19,.122,.068);
     float spec=.172, ice=abs(p.y),seed=cloud(5.78*p+id*1.39);
     if(id<.1){
       float k=cloud(4.92*p+.116*clock+1.246*seed);
       vec3 sun=mix(vec3(2.73,.313,.016),vec3(5.121,2.049,.267),smoothstep(.261,.697,k));
       sun*=1.+.621*(n(p*81.+.132*clock)-.5);
       sun+=vec3(1.1,.572,.234)*(edge*.82+smoothstep(.682,.811,seed));
       gl_FragColor=vec4(sun,1.);return;
     }
     if(id<1.5||id>8.5){
       c=mix(vec3(.164,.133,.112),vec3(1.084,.886,.675),seed);
       c*=.691+.563*n(21.*p-vec3(.784*seed));
     }else if(id<2.5){
       c=mix(vec3(.717,.162,.049),vec3(1.,.874,.562),cloud(vec3(p.x,3.*p.y,p.z)*3.2+seed));
     }else if(id<3.5){
       float ground=cloud(2.361*p+vec3(.52,4.471,1.02)+.64*seed), land=smoothstep(.507,.557,ground);
       c=mix(vec3(.008,.097,.381),vec3(.026,.551,.616),smoothstep(.387,.528,ground));
       c=mix(c,mix(vec3(.488,.49,.146),vec3(.037,.281,.109),smoothstep(.53,.671,ground)),land);
       float snow=smoothstep(.801,.953,ice-.217*seed+.084);
       float clouds=cloud(4.8*p+.49*vec3(seed,n(8.*p),seed)+clock*.019);
       c=mix(c,vec3(.999,.941,.826),max(snow,smoothstep(.568,.714,clouds)));
       haze=vec3(.036,.699,1.626);spec=.669;
     }else if(id<4.5){
       c=mix(vec3(.482,.053,.011),vec3(1.39,.333,.102),seed);
       c+=vec3(.69,.641,.63)*smoothstep(.589,.996,ice-.329*seed);
     }else if(id<6.5){
       float band=p.y+.053*(seed-.5)+.097*(cloud(p*2.)-.481);
       float stripe=sin(27.*band+.31*sin(63.*band))+.472*sin(68.*band)+.184*sin(176.*band);
       if(id<5.5){
         c=mix(vec3(.483,.141,.049),vec3(1.32,1.03,.639),smoothstep(-1.06,.693,stripe));
         c=mix(c,vec3(.92,.164,.047),1.-smoothstep(.038,.164,length((p-vec3(.16,-.229,.955))*vec3(.73,1.48,1.))));
       }else{
         c=mix(vec3(.71,.359,.137),vec3(1.351,1.101,.643),stripe*.289+.592);
       }
       c*=.64+.686*seed;
     }else{
       c=id<7.5?vec3(.137,.816,.793):vec3(.046,.201,.927);
       c*=.567+.797*seed+.093*sin(31.*p.y+2.3*seed);
       haze=vec3(.134,.686,1.12);
     }
     float lambert=max(0.,dot(L,N));
     c*=vec3(.34,.409,.485)+vec3(.16)*(1.-night)+vec3(1.341,.876,.572)*lambert;
     c+=spec*pow(max(0.,dot(normalize(L+V),N)),27.)*vec3(1.28,1.03,.746);
     gl_FragColor=vec4(c+haze*edge,1.);
  }
`
];

// Archive keys are stable. Each instance owns its motion state.
import replies from "../data/replies.json";
const turnAxis = (mesh, base, spin, axis, a) =>
  mesh.quaternion.copy(base).multiply(spin.setFromAxisAngle(axis, a));
const motion = {
  map2: openMap,
  catPurr: (t) => {
    lastPat = t;
    msg("橘子呼噜了两声，又把爪子藏了起来。");
    chime([71, 76, 79]);
  },
  openMap: (showMap) => () => showMap(),
  showCard: (showPostcard, i) => () => showPostcard(i),
  postAction: (i) => action("post" + i),
  towerFlag: (s2) => {
    s2.uniforms.breeze = time;
    afterChunk(
      s2,
      "begin_vertex",
      `
     transformed.z+=uv.x*(.155*sin(breeze*3.7-uv.x*8.)+.077*sin(breeze*5.2-uv.x*11.4));
     transformed.y+=uv.x*.071*sin(5.*breeze-uv.x*8.2);`,
      "uniform float breeze;\n"
    );
  },
  tidePool: (s2) => {
    assign(s2.uniforms, { t: time, dusk: night });
    const vars3 = `varying vec3 stroke;
    uniform float t,dusk;
   `;
    afterChunk(
      s2,
      "begin_vertex",
      `
     // A ballistic stream narrows with speed. Carry noise down the arc in time,
     // not in equal lengths along the tube.
     vec3 center=position-normal*.031;
     float a=atan(center.z,center.x), f=clamp((length(center.xz)-.188)/1.285,0.,1.);
     float pulse=f*6.283-9.52*t+2.*a, turn=uv.y*6.283, speed=length(vec2(1.285,.787-5.624*f));
     float ripple=.47*sin(3.51*pulse)+.31*cos(6.47*pulse+sin(turn))+.22*sin(10.31*pulse-1.17*turn);
     float radius=.037*inversesqrt(speed*.683), drops=smoothstep(.432,1.,f);
     radius*=1.+(.071+.583*drops)*ripple+.068*sin(5.*turn+2.*pulse);
     vec2 path=vec2(cos(a),sin(a));
     center.xz+=vec2(-path.y,path.x)*(.006+.014*drops)*sin(1.397*pulse)*smoothstep(.0,.26,f);
     center.y+=.007*sin(6.2*f-2.38*t+a)*sin(3.14159*f);
     transformed=center+normal*radius;
     stroke=vec3(pulse,turn,f);`,
      vars3
    );
    afterChunk(
      s2,
      "normal_fragment_maps",
      `
     float u=stroke.x,v=stroke.y;
     vec2 ripples=vec2(sin(12.51*u+3.3*v)+.44*sin(19.*u+7.2*v),cos(22.7*u+3.13*v)+.57*cos(44.*u-v));
     normal=normalize(normal+vec3(ripples,0.)*(.053+.148*stroke.z));`,
      vars3
    );
    afterChunk(
      s2,
      "aomap_fragment",
      `
     float gleam=pow(max(.0,1.-abs(${facingGL})),1.159);
     float flow=.51+.32*sin(9.*u+4.*v)+.171*cos(8.72*u+2.43*v), splash=smoothstep(.69,1.,stroke.z);
     float foam=smoothstep(.79,.961,flow)*(.245+.697*stroke.z);
     reflectedLight.indirectDiffuse+=vec3(.542,.814,.901)*(.11+foam+.27*flow+.88*gleam)*mix(1.,.69,dusk);
     diffuseColor.a=clamp(.29+.372*gleam+.331*foam+.242*flow-.19*splash,.08,.967);`
    );
  },
  telescope: (s2) => {
    replaceChunk(
      s2,
      "emissivemap_fragment",
      `
     vec3 positionSky=${worldPointGL};
     vec3 radius=positionSky-vec3(-60.9,15.3,38.9), axis=normalize(vec3(3.1,3.35,4.9));
     float arc=length(radius-axis*dot(axis,radius)), mu=${facingGL};
     vec3 eye=normalize(${viewVectorGL});
     vec3 nrm=${worldNormalGL}, refl=reflect(-eye,nrm);
     float glow=smoothstep(.28,.857,arc)*.346;
     vec3 violet=.49+.47*cos(vec3(.36,2.368,4.27)+8.7*mu+arc*3.731);
     float wash=pow(clamp(dot(refl,normalize(vec3(.48,.47,1.))),0.,1.),51.);
     totalEmissiveRadiance+=glow*violet*vec3(.212,.371,.632)+wash*vec3(.7,.79,1.)+.121*glow;
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.022,.188,.326),.51*smoothstep(.3,.99,arc));`
    );
  },
  ground: () => groundMaterial().onBeforeCompile,
  leaf: (pine) => (s2) => {
    s2.uniforms.cetusWind = time;
    afterChunk(
      s2,
      "begin_vertex",
      `
     vec3 anchor=instanceMatrix[3].xyz;
     float wind=sin(cetusWind*1.62+anchor.x*.43+anchor.z*.37+position.y*1.3);
     transformed.x+=(wind+.47*sin(cetusWind*2.31+anchor.z*2.34+position.x*2.29))*uv.y*.033;
     transformed.y+=cos(1.3*cetusWind+position.z+anchor.x)*.013*uv.y;`,
      "uniform float cetusWind;\n"
    );
    if (pine) {
      afterChunk(
        s2,
        "color_vertex",
        `hoarfrost=smoothstep(12.,20.,(modelMatrix*instanceMatrix[3]).y)*smoothstep(.48,.942,normal.y);`,
        "varying float hoarfrost;\n"
      );
      afterChunk(
        s2,
        "color_fragment",
        `
       float coat=hoarfrost*smoothstep(.3,.76,texture2D(map,vMapUv).g);
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.633,.777,.875),.72*coat);`,
        "varying float hoarfrost;\n"
      );
    }
    replaceChunk(s2, "normal_fragment_begin", leafNormal);
    afterChunk(
      s2,
      "aomap_fragment",
      `
     float edge=pow(1.-abs(${facingGL}),2.);
     reflectedLight.indirectDiffuse+=diffuseColor.rgb*(.18+edge*.137)*max(dot(vViewPosition,normalize(vViewPosition)),.1)/max(length(vViewPosition),.1);`
    );
  },
  rock: (shader) => {
    assign(shader.uniforms, {
      outcropColor: isles.terrainMaps.cliffAlbedo,
      outcropN: isles.terrainMaps.cliffN
    });
    afterChunk(
      shader,
      "begin_vertex",
      `strataP=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;`,
      "varying vec3 strataP;\n"
    );
    afterChunk(
      shader,
      "normal_fragment_maps",
      `
     vec3 faceN=${worldNormalGL}, b=pow(abs(faceN),vec3(5.));
     b/=dot(b,vec3(1.));
     vec2 u=strataP.zy*vec2(.225,.339), v=strataP.xz*.211, w=strataP.xy*vec2(.212,.324);
     vec3 mineral=texture2D(outcropColor,u).rgb*b.x+texture2D(outcropColor,v).rgb*b.y+texture2D(outcropColor,w).rgb*b.z;
     float fault=strataP.y+.143*strataP.x+.091*strataP.z+mineral.r*.71;
     float shale=sin(fault*8.75+.072*sin(fault*4.)), stripe=pow(max(0.,shale),26.);
     float lichen=smoothstep(.1,.823,faceN.y)*smoothstep(.078,.226,mineral.r+.038*sin(strataP.x*4.856+strataP.z*3.061));
     vec3 gneiss=mix(vec3(4.487,6.226,9.166),vec3(2.887,4.925,4.459),lichen);
     diffuseColor.rgb*=clamp(mineral*gneiss,vec3(.28),vec3(1.976))*(.948+shale*.054-.174*stripe);
     vec2 nx=texture2D(outcropN,u).xy*2.-1., ny=texture2D(outcropN,v).xy*2.-1.;
     vec2 nz=texture2D(outcropN,w).xy*2.-1.;
     vec3 chisel=vec3(0.,nx.y,nx.x)*b.x+vec3(ny.x,0.,ny.y)*b.y+vec3(nz.xy,0.)*b.z;
     normal=normalize(normal+mat3(viewMatrix)*(chisel*.83+vec3(0.,cos(fault*8.75)*stripe*.191,0.)));`,
      "varying vec3 strataP;\nuniform sampler2D outcropColor,outcropN;\n"
    );
  },
  grass: (program) => {
    assign(program.uniforms, { windTime: time, meadowReach: isles.falloff, night });
    afterChunk(
      program,
      "beginnormal_vertex",
      `
     vec2 up=vec2(cos(shade.w),sin(shade.w));
     objectNormal.xz=mat2(up.x,-up.y,up.y,up.x)*objectNormal.xz;`,
      rootDeclarations + "uniform float meadowReach;\n"
    );
    replaceChunk(
      program,
      "begin_vertex",
      gustShader +
        `
    float dist=length(loc-cameraPosition);
    float visibility=anchor.w<0.?1.-smoothstep(8.,14.9,dist):1.-smoothstep(40.,67.,dist/meadowReach);
    transformed*=abs(anchor.w)*visibility;
    transformed+=anchor.xyz;
    vColor.rgb*=shade.rgb;
    if(anchor.w>.57){
      float canopy=smoothstep(.12,1.05,position.y+.091*gust);
      float froth=.896+.104*cos(loc.x*1.84+loc.z*2.43+gust*3.);
      vColor.rgb*=mix(vec3(.59,.417,.256),vec3(1.27,1.18,.941)*froth,canopy);
    }
    if(position.y<.94 && color.r>1.17 && anchor.w<.57)vColor.rgb*=vec3(.275,.71,.196);
    if(position.y<.94 && color.r<1.17 && anchor.w<.57 && shade.r>1.)vColor.rgb*=vec3(.193,.473,.18);
  `
    );
    replaceChunk(program, "normal_fragment_begin", leafNormal, "uniform float night;\n");
    afterChunk(
      program,
      "aomap_fragment",
      `reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.058,.099,.02)*(1.-night);`
    );
  },
  paving: (s2) => {
    s2.uniforms.drySalt = isles.terrainMaps.beachAlbedo;
    afterChunk(
      s2,
      "map_fragment",
      `
     vec2 sq=(${worldPointGL}).xz;
     vec3 waves=texture2D(drySalt,sq*.126).rgb, pepper=texture2D(drySalt,sq*1.21).rgb;
     diffuseColor.rgb*=mix(vec3(1.),waves*vec3(3.45,4.231,6.02),.396);
     diffuseColor.rgb*=mix(vec3(1.),pepper*vec3(3.62,4.78,6.32),.23);`,
      "uniform sampler2D drySalt;\n"
    );
  },
  lampLens: (s2) => {
    assign(s2.uniforms, { lampClock: time, nightGlass: night });
    replaceChunk(
      s2,
      "emissivemap_fragment",
      `
     vec3 beamV=normalize(${viewVectorGL});
     vec3 lamp=${worldPointGL}-vec3(-5.5,9.02,-53.);
     float phase=.464*lampClock+.907;
     vec3 optic=vec3(cos(phase),-.055,sin(phase));
     float bloom=pow(abs(dot(normalize(lamp),optic)),14.), flash=pow(abs(dot(beamV,optic)),57.);
     float glass=pow(max(0.,${facingGL}),1.54);
     float gradient=exp2(-13.*lamp.y*lamp.y), line=.5+.5*cos(lamp.y*108.34);
     float glow=(.31+1.08*bloom+1.54*flash)*(.29+.79*glass+.41*line)*(.49+.93*gradient);
     totalEmissiveRadiance=vec3(1.,.624,.293)*(.72+2.079*nightGlass+nightGlass*flash*4.)*glow;
     totalEmissiveRadiance+=vec3(.446,.798,.93)*(.382+.28*line)*(1.-glass)*(.53+.54*nightGlass);`,
      "uniform float lampClock,nightGlass;\n"
    );
  },
  meadowBreeze: (s2) => {
    s2.uniforms.windTime = time;
    replaceChunk(
      s2,
      "begin_vertex",
      gustShader + "transformed=transformed*abs(anchor.w)+anchor.xyz;",
      rootDeclarations
    );
  },
  grassSun: (s2) => bend(s2, true),
  grassShade: (s2) => bend(s2, false),
  signalRadius: (y) =>
    y < 3.541 ? 1.714 - 0.097 * y : y < 4.815 ? 1.377 - 0.11 * (y - 3.541) : 1.243 - 0.106 * (y - 4.815),
  localToWorld: (h2) => (x, y, z) =>
    V(
      h2.x + (h2.cos * x + h2.sin * z) * h2.scale,
      h2.y + y * h2.scale,
      h2.z + (-h2.sin * x + h2.cos * z) * h2.scale
    ),
  towerRadius: (y) => 1.355 - 0.0596 * y,
  millRadius: (y) => 2.188 - 0.0966 * y,
  domeRadius: (y) => 4.976 - 0.137 * min(y, 4.176),
  chimney: (g, rain, smoke) => (p, t) => {
    let near2 = p.distanceToSquared(g.position);
    rain.visible = near2 < 49 * 49;
    for (let j = 0; j < smoke.length; j++) {
      let o = smoke[j],
        age = (j / 14 + t * 0.173) % 1,
        h2 = age * 3.726,
        wind = sin(t * 0.919 - 2.873 * age);
      o.position.set(
        -1.77 + h2 * age * 0.714 + 0.265 * age * wind,
        5.527 + h2,
        -3.136 + sin(j * 4.863 + age * 11.66) * 0.141
      );
      o.material.rotation = j + age * 2.44;
      o.material.opacity = 0.256 * clamp(age * 18) * (1 - age) ** 1.62;
      o.material.color.setRGB(0.931, 0.963, 1.031).multiplyScalar(1 - night.value * 0.763);
      o.scale.setScalar(0.502 + 2.89 * age);
      o.visible = near2 < 94 * 94;
    }
  },
  carriage: (s2, r) => {
    coastFinish.call(isles.carriage, s2, r);
    afterChunk(
      s2,
      "begin_vertex",
      `
     cabinV=position;
     cabinN=normal;`,
      "varying vec3 cabinV,cabinN;\n"
    );
    afterChunk(
      s2,
      "aomap_fragment",
      `
     float along=abs(cabinV.z);
     if(abs(cabinV.x)<1.24&&along<2.71&&cabinV.y<2.493&&cabinV.y>.586){
        float edge=abs(cabinV.x);
        float grip=smoothstep(1.,1.62,cabinV.y)+.55*(1.-smoothstep(1.77,2.559,cabinV.y));
        float shade=(.65+.31*grip)*(.87+.13*edge);
        reflectedLight.indirectDiffuse*=vec3(1.03,.91,.767)*shade;
        reflectedLight.indirectSpecular*=.672;
        for(int j=-2;j<=2;j++){
           vec3 v=vec3(0.,2.386,float(j)*1.124)-cabinV;
           float power=.663/(.123+dot(v,v)), n=.143+.854*max(dot(normalize(v),normalize(cabinN)),0.);
           reflectedLight.indirectDiffuse+=power*n*diffuseColor.rgb*vec3(1.,.541,.19)*(.26+nightLevel);
        }
        float ca=1.-smoothstep(.662,.839,cabinV.y);
        reflectedLight.indirectDiffuse*=1.-.38*smoothstep(.21,.447,edge)*ca;
     }`,
      "varying vec3 cabinV,cabinN;\n"
    );
  },
  sail: (s2, r) => {
    coastFinish.call(isles.canvas2, s2, r);
    afterChunk(
      s2,
      "begin_vertex",
      `
     if(position.z<-.057&&finish.r*255.==6.){
       float along=max(abs(position.y),abs(position.x)), across=min(abs(position.y),abs(position.x));
       float belly=sin(clamp((across-.086)/.926,0.,1.)*PI);
       transformed.z-=.048*belly*sin(weatherTime*2.86-along*4.71+across*1.635);
     }`,
      "uniform float weatherTime;\n"
    );
  },
  felt: (s2) => {
    replaceChunk(s2, "normal_fragment_begin", leafNormal);
  },
  wheelGlass: (wheelBase, pointers, card, throttle) => (heading, speed, turn, t) => {
    wheelBase.rotation.z = -turn * 1.677;
    pointers[0].rotation.z = 2.387 - 4.774 * clamp((abs(speed) * 1.944) / 16);
    pointers[1].rotation.z = 2.111 - 3.887 * clamp(abs(speed) / 9.36) - 0.039 * sin(t * 13);
    card.rotation.z = PI - heading;
    throttle.rotation.x = (0.586 * speed) / 8.23;
  },
  windowGlass: (shader) => {
    assign(shader.uniforms, {
      litRoom: uniform(isles.shelves),
      glassNight: night,
      glassMorning: morning,
      glassEvening: sunset
    });
    replaceChunk(shader, "map_fragment", relief, cabinet);
  },
  steep: (tea, attr, fill, uv, surface3, foam, plume, vapor) =>
    function steep(t, k) {
      const slope = Math.tan(tea.rotation.z);
      for (let j = 0; j < attr.count; j++)
        attr.setY(j, fill(attr.getX(j), attr.getZ(j), uv.getY(j), t, k, slope));
      attr.needsUpdate = true;
      surface3.computeVertexNormals();
      for (const o of foam.children) {
        let p = o.position;
        p.y = fill(p.x, p.z, hypot(p.x, p.z) / 0.2184, t, k, slope) + 0.0013;
      }
      plume.position.copy(tea.position);
      plume.position.x -= 0.385 * sin(tea.rotation.z);
      plume.position.y += 0.736 - 0.018 * k;
      vapor.uniforms.base.value.copy(plume.position);
    },
  teaSurface: (x, z, r, t, k, slope) =>
    0.384 -
    k * 0.013 -
    slope * x +
    Math.pow(r, 17) * 0.0082 +
    73e-5 * sin(24 * x + 57 * z - t * 2.3) * sin(33 * z - 3 * t) +
    k * (0.004 * cos(37 * x - 9 * t) + 0.004 * sin(29 * z + 7 * t)),
  flock: (n, birds, body, wings) => (t) => {
    for (let i = 0; i < n; i++) {
      let [h2, z, x] = birds[i];
      let dir2 = i % 4 === 1 ? -1 : 1,
        r = 10.3 + (i % 5) * 1.718,
        rate = (0.151 + (i % 6) * 0.011) * dir2;
      let a = t * rate + i * 3.875,
        wide = i < 10,
        alt = wide ? 2.45 + h2 * 0.461 : 6.739 + h2 * 0.581;
      const px = wide ? x * 0.624 : 34 + x * 0.466,
        pz = wide ? -29.213 + z * 0.033 : 20.074 + z * 0.236;
      isles.m.position.set(
        px + r * sin(a),
        alt + 1.067 * cos(2 * a + 0.61 * i) + 0.332 * sin(a * 0.787),
        pz + 8.3 * cos(a)
      );
      let slope = V(
        r * cos(a) * dir2,
        (-2.134 * sin(2 * a + 0.61 * i) + 0.262 * cos(a * 0.787)) * dir2,
        -8.3 * sin(a) * dir2
      );
      let yaw = atan2(slope.x, slope.z),
        bank = 0.23 * dir2 + 0.082 * cos(a * 2);
      let pitch = -atan2(slope.y, hypot(slope.x, slope.z));
      isles.m.rotation.set(pitch, yaw, bank, "YXZ");
      isles.m.scale.setScalar(0.862 + 0.223 * sin(i * 4.637));
      isles.m.updateMatrixWorld();
      body.setMatrixAt(i, isles.m.matrixWorld);
      const burst = (0.5 + 0.5 * cos(0.936 * t + i)) ** 2.93,
        phase4 = 7.83 * t + i * 14.03;
      for (let [s2, arm, hand] of wings) {
        isles.inner.rotation.z = s2 * (0.061 + 0.448 * burst * sin(phase4));
        isles.tip.position.set(0.329 * s2, 0.119, 0);
        isles.tip.rotation.z = s2 * (0.053 + 0.447 * burst * sin(phase4 - 0.861));
        isles.inner.updateMatrixWorld();
        arm.setMatrixAt(i, isles.inner.matrixWorld);
        hand.setMatrixAt(i, isles.tip.matrixWorld);
      }
    }
    body.instanceMatrix.needsUpdate = true;
    for (let [, a, b] of wings) a.instanceMatrix.needsUpdate = b.instanceMatrix.needsUpdate = true;
  },
  whale: (s2) => {
    afterChunk(
      s2,
      "roughnessmap_fragment",
      `roughnessFactor=clamp(roughnessFactor+.074*sin(67.0*vMapUv.y+cos(vMapUv.x*21.))+.031*sin(80.*vMapUv.x),.163,.411);`
    );
    afterChunk(
      s2,
      "aomap_fragment",
      `
     float sheen=pow(1.-abs(${facingGL}),2.69);
     reflectedLight.indirectSpecular+=sheen*.159*vec3(.448,.823,1.);`
    );
  },
  hatch: (t, lip, w2) => (open2, dt) => {
    if ((!open2 && !t) || (open2 && t === 1)) return;
    t = clamp(t + dt * (open2 ? 4.714 : -2.668));
    lip.position.y = -0.041 * ease(t * 8);
    lip.position.z = w2 * ease((t - 0.111) / 0.889);
    lip.visible = t < 0.998;
  },
  attach: (anim, g) => (t, dt) => anim(g, t, dt),
  radio: (task, slide, center, axis, dial, key, base, spin, normal) => (t, dt) => {
    slide.value = scaleTo(slide.value, [0.021, -0.051, 0.068][task.count % 3], 8.4, dt);
    dial.position.copy(center).addScaledVector(axis, slide.value);
    turnAxis(key, base, spin, normal, slide.value * 27);
  },
  pendulum: (pend, pose, spin2, axis, t) => (clock) =>
    turnAxis(pend, pose, spin2, axis, (0.137 + 0.123 * exp(-t.since * 1.218)) * sin(clock * PI)),
  escapement: (g, start, spin2, axis, i) => (clock) =>
    turnAxis(g, start, spin2, axis, (i ? 1 : -1) * clock * (i ? 0.848 : 0.666)),
  clockHands:
    (...hands) =>
    (t) =>
      hands.forEach((g, i) => {
        g.rotation.z = -[5.47, 1.22, 3.51][i] - ((i === 2 ? floor(t) : t) * TAU) / [43200, 3600, 60][i];
      }),
  sweepHand: (v, base5, spin2, axis, t) => (time2) =>
    turnAxis(
      v,
      base5,
      spin2,
      axis,
      -0.36 + 0.147 * sin(0.317 * time2) + 0.658 * sin(t.since * 12.44) * exp(-1.97 * t.since)
    ),
  rotateLens:
    (rotor, t, shutter, initial, phase4, up, portable, practical, energy, lamp3, size) => (clock, dt) => {
      rotor += dt * (0.53 + 2.18 * t.progress);
      turnAxis(shutter, initial, phase4, up, rotor);
      let signal = portable ? 0.66 + 0.34 * sin(1.847 * clock) : 1;
      let rel = signal * (1 - 0.611 * t.progress) + 0.043 * sin(rotor * 4);
      practical.w = energy * rel;
      lamp3.scale.x = lamp3.scale.z = size * (1 - 0.72 * t.progress);
    },
  keeperDial: (angle2, key, m, initial, phase4, axis) => (time2, dt) => {
    angle2 += (key.count * 1.512 - angle2) * factor(dt, 3.147);
    turnAxis(m, initial, phase4, axis, -angle2);
  },
  sailboat: (t, initial, scale) => (g, age) => {
    const gust = exp(-t.since * 0.436);
    g.position.y = initial.y + scale * (0.008 + 0.009 * gust) * sin(age * 1.774);
    g.rotation.z = (0.023 + 0.096 * gust) * cos(2.677 * age);
    g.rotation.x = (0.077 + 0.161 * gust) * sin(2.258 * age);
  },
  serviceBell: (task, bell, button, key, y, scale) => () => {
    const t = task.since;
    bell.rotation.z = 0.108 * sin(48 * t) * exp(-6 * t);
    button.position.y = y + 0.136 * scale - 0.028 * sin(PI * clamp(t * 3.823)) * scale;
    key.position.y = 0.033 + 0.043 * abs(sin(14.7 * t)) * exp(-3 * t);
  },
  oven: (task, light, power, door, steam, smoke) => () => {
    const p = task.progress;
    door.rotation.x = 1.538 * p;
    light.w = power * (1 + p * 2.416);
    steam.value = 0.187 + 1.142 * p;
    smoke.visible = steam.value > 0.002;
  },
  steam: (strength2, activity, mesh) => (t) => {
    strength2.value = activity(t);
    mesh.visible = strength2.value > 0.002;
  },
  roll: (task, dough, pin, y, z) => () => {
    const p = clamp(task.since / 1.789),
      f = task.active ? p : 1 - p;
    dough.scale.set(1 + f * 0.414, 1 - f * 0.527, 1 + f * 0.269);
    const a = min(1, task.since / 1.787),
      wave = cos(4 * PI * a);
    pin.position.z = z + 0.137 * wave;
    pin.position.y = y + 0.087 - 0.034 * (task.active ? a : 1 - a);
    pin.rotation.x = -0.32 * wave;
  },
  beater: (turn, start) => (g, t, dt) => {
    turn += dt * (start ? start.progress * 10 : 0);
    g.rotation.y = turn;
  },
  globe: (t, rotation) => (node, clock, dt) => {
    if (t) rotation += dt * (0.046 + 7.42 * exp(-1.453 * t.since));
    node.rotation.set(0, rotation, -0.291, "ZXY");
  },
  printingPress: (task, y, z, roller, gear, sheet) => () => {
    const v = task.count ? clamp(task.since / 2.367) : 0;
    const press = v < 0.291 ? ease(v / 0.291) : 1 - ease((v - 0.421) / 0.238);
    roller.position.y = y - 0.164 * press;
    gear.rotation.y = press * 3.871;
    gear.position.y = y + 0.801 - 0.121 * press;
    sheet.position.z = z - 0.034 + 0.196 * (1 - ease(v / 0.218) + ease((v - 0.57) / 0.36));
  },
  sodaTap: (task, lever, jet, glass) => () => {
    const t = task.since,
      level = task.count ? clamp((t - 0.165) / 1.817) : 0.776;
    lever.rotation.x = task.count ? 1.237 * (1 - ease((t - 1.672) * 2.716)) * ease(t * 4.61) : 0;
    jet.visible = t > 0.101 && t < 2.033;
    jet.scale.y = max(0.012, (0.266 - level * 0.178) / 0.266);
    glass.scale.y = 0.034 + 0.997 * level;
  },
  garden: (task, jug, stream, tree, y, soil) => (t) => {
    const d = task.since,
      tilt = ease(d * 1.519) * (1 - ease((d - 2.264) * 1.514));
    jug.rotation.z = 0.849 * tilt;
    jug.position.y = y + 0.712 * tilt;
    stream.visible = tilt > 0.976;
    stream.scale.y = 0.989 + 0.116 * sin(t * 23.6);
    const f = clamp((d - 2.525) * 1.197);
    tree.visible = f > 0 && f < 1;
    tree.position.y = soil + 0.307 - 0.291 * ease((f - 0.811) * 5.291);
    tree.scale.setScalar(ease(f * 1.863));
  },
  deskLamp: (toggle, light5, full, g) => () => {
    let v = 1 - toggle.progress;
    light5.w = full * v;
    g.visible = v > 0.36;
  },
  typewriter: (task, x, carriage, key) => () => {
    const t = task.since,
      u = task.count ? clamp(t / 2.147) : 0;
    carriage.position.x = x - (u < 0.86 ? floor(18 * u) * 0.009 : (1 - u) * 0.96);
    key.rotation.x = t < 1.927 ? -0.844 * abs(sin(t * 27.31)) : 0;
  },
  cakeStand: (angle2, turn) => (g, t, dt) => {
    angle2 += dt * (0.116 + 4.91 * exp(-1.042 * turn.since));
    g.rotation.y = angle2;
  },
  icing: (action2, n, i) => (o) => {
    let t = clamp((action2.progress - n * 0.106) * 8.28);
    o.scale.setScalar(max(0.001, i ? t : 1 - t));
  },
  turnPage: (t) => (g) => (g.rotation.z = PI * t.progress),
  stamp: (t, a, mark) => (g) => {
    const d = t.since,
      v = ease(d * 2.86) - ease((d - 0.637) * 2.036),
      e = a.frame.elements;
    g.position.x = e[12] - 0.106 + 0.226 * v;
    g.position.z = e[14] + 0.053 + 0.053 * v;
    g.position.y = e[13] + 0.046 - 0.041 * v + abs(sin(PI * v)) * 0.157;
    mark.visible = t.count > 0 && d > 0.314;
  },
  pianoNotes: (song) => (v) => song.slice(((v.count - 1) % 3) * 4, ((v.count - 1) % 3) * 4 + 4),
  pianoKeys: (t, j) => (o) => {
    const key = 9 + ((t.count * 3 + floor(t.since / 0.142) * 2) % 8);
    o.position.y = 0.786 - (t.since < 0.55 && j === key ? 0.021 : 0);
  },
  chocolatier:
    (task, yaw, slot, wheel, mould, jet, ...trays) =>
    (time) => {
      const t = task.since,
        flow = ease((t - 0.28) * 4.23) * ease((1.467 - t) * 5.161);
      const index = task.count ? (task.count - 1) % 7 : -1;
      const a = yaw - slot * (index - (1 - ease(t * 2.59)));
      wheel.rotation.x = 1.168 * flow;
      mould.rotation.y = a;
      trays.forEach((tray, j) => {
        tray.rotation.y = a + j * slot;
        tray.visible = j <= index;
        tray.scale.y = j === index ? max(0.001, ease((t - 0.591) * 1.219)) : 1;
      });
      jet.visible = flow > 0;
      jet.scale.y = 0.022 + ease((t - 0.343) * 3.5) - 0.271 * ease((t - 0.623) * 1.184);
      jet.scale.z = jet.scale.x = max(0.001, flow * (0.918 + 0.1 * cos(time * 24)));
    },
  popUp: (t, shine, value) => (g, time2, dt) => {
    const a = 1 - 0.965 * t.progress;
    g.scale.y = a;
    g.rotation.x = 0.497 * t.progress;
    shine.w = value * a;
  },
  grindingLabel: (n) => (t) => (t.active ? "松开磨盘" : n ? "碾一把金穗" : "推转石磨"),
  grindingReply: (n) => (t) =>
    t.active ? (n ? "新碾的麦粒落进了木斗。" : "石磨转起来，一线细粉落进筛子。") : "磨盘慢慢停下了。",
  mill: (spin, task, stone, shaft, wheel, grains) => (t, dt) => {
    spin.value += dt * (0.034 + task.progress * 2.804);
    stone.rotation.y = shaft.rotation.y = spin.value;
    wheel.rotation.y = -2 * spin.value + 0.076;
    grains.forEach((grain, i) => {
      grain.visible = task.progress > 0.133;
      grain.position.y = 0.379 - 0.123 * ((i * 0.25 + t * 3.146) % 1);
    });
  },
  governor: (t) => (g) => {
    g.rotation.z = -0.367 - 2.412 * t.progress;
  },
  bobbin: (g, t) => {
    g.rotation.y = 0.227 * cos(t * 3.691) + 0.212 * sin(t * 4.89);
    g.rotation.x = 0.234 * cos(t * 5);
  },
  grinder: (t) => (g) => {
    let p = clamp(t.since * 0.357);
    g.rotation.z = -0.41 + 0.132 * sin(p * PI * 12);
    g.position.y = 0.911 + abs(sin(p * PI * 6)) * 0.122;
  },
  boil: (power, t, glow5, base5) => () => {
    power.value = clamp(5.417 - t.since);
    glow5.w = base5 * (1 + 2.586 * power.value);
  },
  distiller: (t, power) => (o, h2) => {
    o.rotation.y = TAU * 3.1 * clamp(t.since / 4);
    o.position.y = 1.049 + 0.039 * power.value * sin(h2 * 13);
  },
  steamHead: (power) => () => 0.319 + power.value,
  millSpin: (angle2, t) => (o, time2, dt) => {
    angle2 += dt * 8.65 * clamp(3.373 - t.since);
    o.rotation.y = angle2;
  },
  distillDrop: (t, tray) => (g) => {
    const f = (t.since * 2.65) % 1,
      u = clamp((f - 0.61) * 2.69);
    g.visible = t.since > 0.331 && t.since < 5.417;
    g.scale.setScalar(0.171 + 0.839 * clamp(f * 2.292));
    g.scale.y *= 1 + 0.364 * u;
    g.position.y = tray.frame.elements[13] + 0.211 - 0.074 * u * u - 0.008 * g.scale.y;
  },
  gauge: (t) => (g, clock) => {
    const a = ease(t.since * 0.593) * clamp((6 - t.since) * 0.513);
    g.rotation.z = -0.189 - 0.984 * a - 0.029 * sin(clock * 9.2) * a;
  },
  hoist: (task, pulley, left, right, basket) => () => {
    const p = task.progress;
    pulley.rotation.x = p * 7.392;
    left.scale.y = right.scale.y = 1 - 0.613 * p;
    basket.position.y = 0.041 + 0.883 * p;
  },
  balance: (task, needle, pan, y) => () => {
    const t = task.since;
    needle.rotation.z =
      -2.042 * ease(t * 2.186) * (task.count > 0 ? 1 : 0) + sin(21.13 * t) * 0.61 * exp(-2.28 * t);
    pan.position.y = y + 0.449 + 0.016 * sin(33.123 * t) * exp(-2.58 * t);
  },
  hen: (task, i, q, baby) => (g, t) => {
    const active2 = task.since > 0.233 * i && task.since < 3.778;
    const a =
      (active2 ? 1.514 : 0.361) * Math.pow(max(0, sin(t * (active2 ? 9.671 : 1.952) + 3.17 * i)), 3);
    g.rotation.order = "YXZ";
    g.rotation.x = a;
    g.position.y = q.frame.elements[13] + (0.315 - 0.128 * a) * (baby ? 0.539 : 1);
  },
  peck: (task) => (g, t) => {
    g.visible = task.since < 4.83;
    g.position.y = 0.266 * (1 - ease(task.since * 3.776));
    g.scale.y = 0.1 + 0.9 * (1 - ease((task.since - 2.431) / 2.423));
  },
  wishReply: (texts) => (t) => "你把「" + texts[(t.count + 2) % texts.length] + "」系在了风里。",
  chimes: (t, i) => (g, clock) => {
    let age = t.since - i * 0.163;
    g.rotation.z =
      0.063 * sin(1.873 * clock + i * 0.761) + (age > 0 ? 0.548 * sin(6.471 * age) * exp(-0.962 * age) : 0);
    g.rotation.x = 0.079 * cos(clock + i);
  },
  wishSlip: (t, m) => (g, clock) => {
    g.visible = (t.count - 1) % 3 === m;
    g.rotation.z = 0.139 * cos(clock * 2.482) + 0.171 * sin(t.since * 6) * exp(-t.since);
  },
  drum: (t, j) => (g, clock) => {
    const age = t.since - (j < 0 ? 0 : 0.218);
    g.rotation.z = 0.223 * j;
    g.rotation.x = -0.028 - (age > 0 && age < 0.436 ? 0.829 * sin((age * PI) / 0.218) ** 6 : 0);
  },
  write: (t, j) => (g) => {
    let value = clamp(t.value * 4 - j);
    g.visible = value > 0;
    g.scale.z = value;
    g.position.z = -0.407 - 0.102 * (1 - value);
  },
  brush: (t) => (g) => {
    let s2 = t.value * 4,
      i = min(3, floor(s2)),
      v = s2 - i;
    let lift = abs(cos(v * PI)) ** 12;
    const ready = ease(clamp(s2 * 8) * clamp((4 - s2) * 8));
    const x = 0.233 - i * 0.158 + 0.049 * sin(3 * TAU * v);
    g.position.set(
      0.448 - 0.564 + (0.564 + x) * ready,
      0.443 + 0.066 + (-0.031 + 0.114 * lift) * ready,
      -0.46 + 0.165 + (-0.195 + 0.172 * v) * ready
    );
    g.rotation.z = -0.437 + 0.223 * ready + 0.051 * sin(3 * TAU * v);
  },
  koto: (t) => (g) => {
    const age = t.since / 0.142;
    g.position.z = -0.462 + (age < 14 ? -0.16 + 0.0259 * age : -0.245);
    g.position.y = age < 14 ? 0.635 + 0.043 * abs(sin(age * PI)) : 0.386;
    g.rotation.z = age < 14 ? 0.317 * sin(PI * age) : 0;
  },
  pourTea: (task, pot, stream, cup, steam, vapour) => () => {
    const t = task.since,
      v = ease(t * 1.77) * ease((2.39 - t) * 1.79);
    pot.rotation.z = 0.699 * v;
    pot.position.y = 0.424 + 0.219 * v;
    pot.position.x = 0.759 - 0.037 * v;
    stream.visible = v > 0.751;
    stream.scale.y = 0.407 + 0.127 * v;
    stream.scale.x = stream.scale.z = ease((v - 0.751) * 4.02);
    cup.position.y = 0.451 + 0.014 * ease((t - 0.458) * 0.69);
    steam.value = 0.217 + 0.891 * ease((t - 0.46) * 3) * exp(-t * 0.124);
    vapour.visible = steam.value > 0.002;
  },
  openFan: (t, prev4, place, an, pos, paper) => () => {
    const next = 1 - 0.94 * t.progress;
    if (next === prev4) return;
    prev4 = next;
    place(next);
    an.position.copyArray(pos.array);
    an.position.needsUpdate = true;
    for (let i = 0; i < an.normal.count; i++) an.normal.copyAt(i, paper.attributes.normal, i);
    an.normal.needsUpdate = true;
  },
  fanRib: (arc, count, rad, pos, paper) => (open2) => {
    const step = (arc * open2) / count;
    for (let y = 0; y <= 2; y++)
      for (let j = 0; j <= count; j++) {
        const angle2 = (j - count / 2) * step,
          rr = rad - y * 0.154;
        const depth = rr * sqrt(max(0, 4 * (sin((0.5 * arc) / count) ** 2 - sin(0.5 * step) ** 2) + 39e-5));
        pos.setXYZ(j + (count + 1) * y, rr * sin(angle2), rr * cos(angle2), depth * (j % 2));
      }
    pos.needsUpdate = true;
    paper.computeVertexNormals();
  },
  fanAngle: (arc, j, t) => (g) => {
    g.rotation.z = ((arc * j) / 16) * (1 - 0.94 * t.progress);
  },
  fanLeaf: (t, i) => (g, time2) => {
    const v = (t.since - 0.411 - 0.089 * i) * 0.417;
    g.visible = t.count > 0 && !t.active && v > 0 && v < 1;
    if (g.visible) {
      g.position.set(
        0.139 + 0.464 * sin(7 * v + i * 2.43),
        0.801 + sin(v * PI) * 0.681 - 0.771 * v,
        -0.32 + v * 1.317
      );
      g.rotation.set(0.16 * sin(9 * v + i), v * 7 + i, 0.33 * cos(time2 * 6 + i));
      g.scale.setScalar(min(1, v * 8, (1 - v) * 6));
    }
  },
  orreryKey: (t) => (g) => (g.rotation.z = -2.063 - TAU * t.progress),
  sun: (sun2, switcher, power, full) => (clock, dt) => {
    sun2.rotation.y += dt * (0.077 + 0.114 * switcher.progress);
    power.w = full * (1 + 0.086 * sin(clock * 1.819) + 0.168 * switcher.progress);
  },
  planet:
    (orbit, speed, switcher, rotor, start, spin2, p, rad, radial, pole, axle, height, ball) =>
    (clock, dt) => {
      orbit += dt * speed * (0.342 + switcher.progress * 4.57);
      turnAxis(rotor, start, spin2, isles.yAxis, orbit);
      p.set(0, -0.144, rad).applyQuaternion(rotor.quaternion);
      radial.rotation.y = atan2(p.x, p.z);
      radial.scale.z = hypot(p.x, p.z) / 0.987;
      pole.position.set(p.x, axle, p.z);
      pole.scale.y = height + p.y - axle;
      ball.rotation.y += dt * (0.247 + switcher.progress * 0.511);
    },
  moon: (moon2, switcher) => (time2, dt) => {
    moon2.rotation.y += dt * (0.531 + switcher.progress * 1.59);
  },
  focusScope: (a, start, spin2, axis, t, b) => () => {
    turnAxis(a, start, spin2, axis, 0.661 * t.progress);
    b.rotation.x = 0.447 + 0.398 * t.progress;
  },
  constellation: (lamp, task, stars, dust) => (time) => {
    const p = task.progress;
    lamp.visible = p > 0.003;
    lamp.scale.setScalar(p * 1.127);
    stars.visible = dust.visible = p > 0.001;
    stars.position.y = 3.951 * (1 - p);
    stars.scale.setScalar(p);
    dust.rotation.y = 0.013 * time;
    dust.scale.setScalar(p);
  },
  hearthLamp: (light5, value, heat) => (t) => (light5.w = value * heat(t)),
  heat: (action2) => (t) =>
    (0.712 + action2.progress * 0.697) *
    (0.989 + 0.082 * cos(8 * t) + 0.049 * sin(19.41 * t) + 0.017 * cos(33.11 * t)),
  embers: (action2) => (o) => {
    o.visible = action2.progress > 0.217;
    o.position.y = 0.574 + 0.07 * (1 - action2.progress);
  },
  smoke: (heat) => (t) => 0.616 * heat(t),
  flame: (heat, j) => (o, t) => {
    o.scale.y = heat(t) * (0.738 + 0.369 * cos(7.23 * t + j * 3.49) + 0.143 * sin(5 * t));
    o.rotation.z = 0.274 * sin(4.66 * t + j * 2.3);
  },
  sparks: (heat) => (t) => 0.656 * heat(t),
  punchTicket: (task, lever, ticket) => () => {
    const t = task.since;
    lever.rotation.x = 1.683 * sin(PI * clamp(t * 1.778));
    ticket.scale.z = task.count ? 0.081 + 1.189 * ease((t - 0.227) * 2.334) : 0.429;
  },
  train: (i, task, angle, start) => (car, t, dt) => {
    if (!i) {
      if (task.active) start = angle += task.progress * dt * 1.062;
      else if (task.count) {
        const station = ceil((start + 0.519) / TAU) * TAU - 0.514;
        angle = lerp(start, station, ease(task.since / max(0.659, (station - start) * 1.174)));
      }
      task.angle = angle;
    }
    car.rotation.y = (task.angle ?? angle) - i * 0.537;
  },
  heading: (g, base5, spin2, axis, angle2) => (time2, dt) =>
    turnAxis(g, base5, spin2, axis, angle2(time2, dt)),
  keyLight: (pulse) => () => 0.211 * pulse(),
  keyPulse: (t) => () => {
    let j = t.since / t.interval,
      n = floor(j);
    return n < 19 && t.notes[n] ? sin((j - n) * PI) : 0;
  },
  signalLight: (lit, pulse, lamp3, power) => () => {
    lit.visible = pulse() > 0.126;
    lamp3.w = power * pulse();
  },
  mirror: (angle2, t, lamp3, power) => (time2, dt) => {
    angle2 += (0.24 + 4.431 * exp(-0.703 * t.since)) * dt;
    lamp3.w = power * (0.284 + 0.652 * Math.pow(0.5 + 0.5 * cos(3 * angle2), 2));
    return angle2;
  },
  flag: (i, t) => (s2) => 0.113 * sin(s2 * 1.518 + i * 3.739) + PI * t.progress,
  horn: (t) => (time2) =>
    0.719 - 2.358 * ease(clamp(0.394 * (3 - t.since)) * clamp(t.since * 3)) + 0.041 * cos(time2 * 4),
  compassFace: (b, t) => () => b(t),
  compassNeedle: (north) => (t) =>
    north +
    t.count * TAU -
    (t.since < 2.347 ? TAU * (1 - ease(t.since / 2.347)) : 0) +
    0.461 * sin(t.since * 10.16) * exp(-0.856 * t.since)
};

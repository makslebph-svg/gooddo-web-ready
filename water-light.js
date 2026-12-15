// Geometry is registered to the uncropped 16:9 photographs (416 × 234 units).
// Soft silhouettes keep the projected light behind faces, clothing and camera gear.
self.createWaterLight = function (water) {
    const scenes = [
      {
        floor: [179, 155], roof: [7, 40],
        silhouettes: [
          'M66 190 L87 130 L95 105 L109 82 L123 83 L124 103 L138 108 L131 130 L120 127 L124 186 L105 186 L102 150 L77 191Z',
          'M120 165 L120 129 Q132 85 180 90 L298 90 Q348 96 339 170 L320 188 H136Z'
        ]
      },
      {
        floor: [162, 139], roof: [0, 69],
        silhouettes: [
          'M136 146 L146 111 L156 92 L166 96 L165 113 L177 110 L174 124 L162 124 L162 146Z',
          'M166 144 V109 L180 96 H253 L271 109 V146Z',
          'M255 141 L284 143 L292 127 L288 105 L309 99 L319 121 L345 163 L335 207 L328 222 L309 222 L311 211 L292 200 L279 181 L257 174Z',
          'M253 223 L276 177 H287 L306 224 H300 L282 186 L258 224Z'
        ]
      },
      {
        floor: [164, 132], roof: [0, 81],
        silhouettes: [
          'M99 108 L111 73 L130 67 L142 101 L165 100 L162 125 L140 134 L152 226 H109 L102 161Z',
          'M149 137 L165 100 H178 L179 109 L200 101 H240 L253 121 V138Z',
          'M241 141 H254 L266 126 L263 110 L277 106 L291 123 L300 160 L288 190 H275 L257 165 L242 155Z',
          'M240 189 L257 155 H265 L276 190 H272 L260 161 L244 189Z'
        ]
      },
      {
        floor: [168, 128], roof: [0, 82],
        silhouettes: [
          'M275 112 L286 82 L293 78 L296 57 L310 51 L319 57 L320 75 L328 84 L331 105 L327 136 L332 211 L316 215 L300 167 L299 214 L277 214 L288 199 L286 128Z',
          'M153 132 L155 96 L167 95 L171 110 L179 109 L175 126 L178 159 L158 159Z',
          'M172 132 L181 107 H230 L236 130 L247 114 L247 144 L226 148 L231 130Z'
        ]
      }
    ];
    const mask = typeof document === 'undefined' ? new OffscreenCanvas(1248,702) : document.createElement('canvas');
    mask.width = 1248;
    mask.height = 702;
    const ctx = mask.getContext('2d');
    function prepareMask(scene) {
      ctx.setTransform(3, 0, 0, 3, 0, 0);
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, 416, 234);
      ctx.fillStyle = '#000';
      ctx.shadowColor = '#000';
      ctx.shadowBlur = 7;
      for (const path of scene.silhouettes) ctx.fill(new Path2D(path));
      ctx.shadowBlur = 0;
    }
    const gl = water.getContext('webgl', {alpha:true, antialias:false, premultipliedAlpha:false});
    if (!gl) return null;
    const program = gl.createProgram();
    function compile(type, source) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    compile(gl.VERTEX_SHADER, `
      attribute vec2 position;
      varying vec2 uv;
      void main(){
        uv=vec2(position.x,-position.y)*.5+.5;
        gl_Position=vec4(position,0.,1.);
      }`);
    compile(gl.FRAGMENT_SHADER, `
      precision highp float;
      varying vec2 uv;
      uniform sampler2D photo;
      uniform vec4 view;
      uniform float time;
      uniform sampler2D visibilityMap;
      uniform vec4 planes;

      // Project a superposition of refracted wave fronts onto a receding plane.
      float caustic(vec2 q, float t) {
        vec2 swell = sin(q.yx * .68 + vec2(t, -.86*t) + sin(q * .39 + .61*t));
        vec2 wave = q + 1.14*swell + .36*sin(q.yx*1.28 - t*.56);
        vec2 slope = sin(wave + vec2(.36*t,-.43*t));
        float fold = slope.x + .83*slope.y + .34*cos(wave.x - wave.y + t*.23);
        float ridge = 1.0/(1.0 + 53.0*fold*fold);
        float envelope = .69 + .31*cos(.51*q.x + .33*q.y + .6*t);
        return envelope * (ridge + .19/(1.0 + 4.0*fold*fold));
      }

      void main() {
        vec2 p = uv*view.xy + view.zw;
        vec3 base = texture2D(photo,p).rgb;
        float visible = texture2D(visibilityMap,p).r;
        float cyan = smoothstep(.07,.30,min(base.g,base.b)-base.r);
        float side = abs(p.x-.5)*2.;
        float floorY = mix(planes.y, planes.x, smoothstep(.25,1.,side));
        float roofY = mix(planes.w, planes.z, smoothstep(.24,.68,side));
        float floorMask = smoothstep(floorY-.018,floorY+.025,p.y);
        float roofMask = 1.-smoothstep(roofY-.02,roofY+.035,p.y);
        float ground = max(p.y-floorY,0.);
        float depth = 1.0/(.42 + 1.9*ground);
        vec2 floorUV = vec2((p.x-.5)*24.,ground*35.)*depth;
        vec2 roofUV = vec2((p.x-.5)*20.,(roofY-p.y)*18.)/(.61+max(roofY-p.y,0.));
        vec2 wallUV = vec2(side*14.,p.y*19.)/(.83+.42*side);
        vec2 surface = mix(mix(wallUV,roofUV,roofMask),floorUV,floorMask);
        float glint = caustic(surface,time) + .38*caustic(surface.yx*1.37+12.,-time*.69);
        float illumination = .075 + .135*floorMask + .058*roofMask + .076*cyan;
        float lightness = dot(base,vec3(.2126,.7152,.0722));
        float brightness = smoothstep(.035,.35,lightness);
        vec3 light = mix(vec3(1.,.93,.79),vec3(.76,.98,1.),cyan);
        vec2 flow = sin(p.yx*48. + time + sin(p*27.-time*.5));
        vec3 ripple = texture2D(photo,p+flow*vec2(.0012,.002)*cyan).rgb;
        float amount = clamp(glint*illumination*brightness,0.,.32);
        float refraction = cyan*.63;
        float alpha = max(.001,amount + refraction*(1.-amount));
        vec3 color = mix(ripple,light,amount/alpha);
        gl_FragColor = vec4(color,alpha*visible);
      }`);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,3,-1,-1,3]), gl.STATIC_DRAW);
    const attr = gl.getAttribLocation(program,'position');
    gl.enableVertexAttribArray(attr);
    gl.vertexAttribPointer(attr,2,gl.FLOAT,false,0,0);
    function makeTexture(unit, name) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      for (const axis of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) {
        gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE);
      }
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.uniform1i(gl.getUniformLocation(program,name),unit);
    }
    makeTexture(0,'photo');
    makeTexture(1,'visibilityMap');
    const view = gl.getUniformLocation(program,'view');
    const time = gl.getUniformLocation(program,'time');
    const planes = gl.getUniformLocation(program,'planes');
    let previous;
    return (image, index, elapsed, crop) => {
      if (previous !== image) {
        const scene = scenes[index];
        prepareMask(scene);
        gl.activeTexture(gl.TEXTURE1);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,mask);
        gl.activeTexture(gl.TEXTURE0);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
        gl.uniform4fv(planes,[...scene.floor,...scene.roof].map(y=>y/234));
        previous = image;
      }
      const ratio = water.width / water.height / ((image.naturalWidth || image.width)/(image.naturalHeight || image.height));
      const w = Math.min(1,ratio), h = Math.min(1,1/ratio);
      gl.viewport(0,0,water.width,water.height);
      gl.uniform4f(view,w,h,(1-w)*crop,(1-h)/2);
      gl.uniform1f(time,elapsed*.00054);
      gl.drawArrays(gl.TRIANGLES,0,3);
    };
};


if (typeof document === 'undefined') {
  let canvas, draw, still, timer;
  let generation = 0;
  self.onmessage = ({data}) => {
    const token = ++generation;
    clearTimeout(timer);
    still?.close();
    still = null;
    if (data.stop) return;
    if (data.canvas) canvas = data.canvas;
    createImageBitmap(data.blob).then(image => {
      if (token !== generation) { image.close(); return; }
      still = image;
      begin(data);
    }).catch(() => {
      if (token === generation) self.postMessage({error:true,id:data.id});
    });
  };
  function begin(data) {
    if (canvas.width !== data.width || canvas.height !== data.height) {
      canvas.width = data.width;
      canvas.height = data.height;
    }
    draw ??= self.createWaterLight(canvas);
    if (!draw) throw new Error('Worker WebGL unavailable');
    const start = performance.now();
    function paint() {
      const elapsed = performance.now() - start;
      if (elapsed > 24000) return;
      draw(still, data.index, elapsed, data.crop);
      timer = setTimeout(paint, data.interval);
    }
    paint();
    self.postMessage({id:data.id});
  }
}

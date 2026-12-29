/** Packed H.264 loop: straight color on the left, grayscale alpha on the right. */
export const DAD_VIDEO = {
  src: "/lobby/v10/dad-packed.mp4",
  poster: "/lobby/v10/dad-still.webp",
  contentWidth: 520,
  contentHeight: 1047,
} as const;

const VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const FRAG = `
precision mediump float;
varying vec2 vUv;
uniform sampler2D uFrame;
uniform vec2 uTexel;
uniform float uContentV;
void main() {
  float y = (1.0 - vUv.y) * uContentV;
  float inset = uTexel.x * 0.75;
  float colorX = mix(inset, 0.5 - inset, vUv.x);
  float alphaX = mix(0.5 + inset, 1.0 - inset, vUv.x);
  vec3 straight = texture2D(uFrame, vec2(colorX, y)).rgb;
  float alpha = texture2D(uFrame, vec2(alphaX, y)).g;
  if (alpha < 0.012) {
    gl_FragColor = vec4(0.0);
    return;
  }
  gl_FragColor = vec4(straight * alpha, alpha);
}
`;

function compile(gl: WebGLRenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error("shader");
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(shader) || "compile");
  }
  return shader;
}

function makeVideo(src: string): HTMLVideoElement {
  const video = document.createElement("video");
  video.muted = true;
  video.defaultMuted = true;
  video.playsInline = true;
  video.setAttribute("playsinline", "");
  video.setAttribute("webkit-playsinline", "");
  video.preload = "auto";
  video.crossOrigin = "anonymous";
  video.src = src;
  video.setAttribute("aria-hidden", "true");
  video.style.cssText = "position:fixed;width:1px;height:1px;opacity:0;visibility:hidden;pointer-events:none;left:-9999px;bottom:0;";
  document.body.appendChild(video);
  return video;
}

export interface DadVideoHandle {
  stop: () => void;
}

/**
 * One muted inline video. At the end it seeks to 0 and plays again.
 * The canvas keeps redrawing the last uploaded frame during that seek,
 * so the loop does not blank, skip ahead, or start a second decoder.
 */
export function playDadVideo(
  canvas: HTMLCanvasElement,
  options: { reduced: boolean; onReady: () => void; onFallback: () => void },
): DadVideoHandle {
  let stopped = false;
  let raf = 0;
  let frameHandle = 0;
  let hasFrame = false;
  let looping = false;

  const probe = document.createElement("video");
  const canPlay = probe.canPlayType('video/mp4; codecs="avc1.640028"') || probe.canPlayType("video/mp4");
  const gl = canvas.getContext("webgl", {
    alpha: true,
    premultipliedAlpha: true,
    preserveDrawingBuffer: true,
    antialias: false,
    depth: false,
    stencil: false,
  });

  if (!gl || options.reduced || !canPlay) {
    options.onFallback();
    return { stop: () => undefined };
  }

  const video = makeVideo(DAD_VIDEO.src);

  const program = gl.createProgram();
  if (!program) {
    video.remove();
    options.onFallback();
    return { stop: () => undefined };
  }
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERT));
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(program);
  gl.useProgram(program);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(program, "aPos");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  const texelLoc = gl.getUniformLocation(program, "uTexel");
  const contentLoc = gl.getUniformLocation(program, "uContentV");

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  let drew = false;

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const width = Math.max(1, Math.round(rect.width * dpr));
    const height = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
  };

  const paint = () => {
    resize();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniform2f(texelLoc, 1 / Math.max(1, video.videoWidth), 1 / Math.max(1, video.videoHeight));
    gl.uniform1f(contentLoc, DAD_VIDEO.contentHeight / Math.max(1, video.videoHeight));
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  const drawVideo = () => {
    if (video.readyState < 2 || video.videoWidth < 2) {
      if (hasFrame) paint();
      return;
    }
    resize();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
    hasFrame = true;
    paint();
    if (!drew) {
      drew = true;
      options.onReady();
    }
  };

  const restart = () => {
    if (stopped || looping) return;
    looping = true;
    const onSeeked = () => {
      video.removeEventListener("seeked", onSeeked);
      if (stopped) return;
      void video.play().then(() => {
        looping = false;
      }).catch(() => {
        looping = false;
        options.onFallback();
      });
    };
    video.addEventListener("seeked", onSeeked);
    video.currentTime = 0;
  };

  const schedule = () => {
    if (stopped) return;
    const anyVideo = video as HTMLVideoElement & {
      requestVideoFrameCallback?: (cb: (now: number, meta: { mediaTime: number }) => void) => number;
      cancelVideoFrameCallback?: (handle: number) => void;
    };
    if (typeof anyVideo.requestVideoFrameCallback === "function") {
      frameHandle = anyVideo.requestVideoFrameCallback((_now, meta) => {
        if (stopped) return;
        if (!looping) drawVideo();
        else if (hasFrame) paint();
        if (!looping && (video.ended || (video.duration > 0 && meta.mediaTime >= video.duration - 0.001))) {
          restart();
        }
        schedule();
      });
    } else {
      raf = window.requestAnimationFrame(() => {
        if (stopped) return;
        if (!looping) drawVideo();
        else if (hasFrame) paint();
        if (!looping && video.ended) restart();
        schedule();
      });
    }
  };

  const onEnded = () => restart();

  const onVisibility = () => {
    if (document.hidden) {
      video.pause();
    } else {
      void video.play().catch(() => options.onFallback());
      schedule();
    }
  };

  const start = async () => {
    try {
      await video.play();
      if (stopped) return;
      schedule();
    } catch {
      if (!stopped) options.onFallback();
    }
  };

  const onError = () => {
    if (!stopped) options.onFallback();
  };
  video.addEventListener("ended", onEnded);
  video.addEventListener("error", onError);
  document.addEventListener("visibilitychange", onVisibility);
  void start();

  return {
    stop: () => {
      stopped = true;
      window.cancelAnimationFrame(raf);
      const anyVideo = video as HTMLVideoElement & { cancelVideoFrameCallback?: (handle: number) => void };
      anyVideo.cancelVideoFrameCallback?.(frameHandle);
      video.removeEventListener("ended", onEnded);
      video.removeEventListener("error", onError);
      document.removeEventListener("visibilitychange", onVisibility);
      video.pause();
      video.removeAttribute("src");
      video.load();
      video.remove();
    },
  };
}

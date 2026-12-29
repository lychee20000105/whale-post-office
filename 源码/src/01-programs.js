// Compile exact shader pairs while the scene is decoding. A match transfers ownership to Three.
function primePrograms(renderer, hi) {
  const gl = renderer.getContext();
  const [lines, sources, variants] = JSON.parse(new TextDecoder().decode(kit.unzip(programCatalog)));
  const source = sources.map((ids) => ids.map((i) => lines[i]).join("\n"));
  const pending = new Set();
  renderer.prelinked = (vs, fs) => {
    for (const item of pending)
      if (item.vs === vs && item.fs === fs) {
        pending.delete(item);
        return item;
      }
  };
  for (const [v, f] of variants[hi ? 0 : 1]) {
    const program = gl.createProgram(),
      vs = source[v],
      fs = source[f];
    function compile(kind, text) {
      const shader = gl.createShader(kind);
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      return shader;
    }
    const vertex = compile(gl.VERTEX_SHADER, vs),
      fragment = compile(gl.FRAGMENT_SHADER, fs);
    gl.linkProgram(program);
    pending.add({ vs, fs, program, vertex, fragment });
  }

  gl.flush();
  const ready = (async () => {
    const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const parallel = gl.getExtension("KHR_parallel_shader_compile");
    // Without parallel status Three will query the layout when the program is first used.
    if (!parallel) return;
    const end = performance.now() + 1500;
    for (const { program } of pending) {
      while (performance.now() < end && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR))
        await pause(12);
    }
    for (const item of pending) item.layout = renderer.inspectLayout(gl, item.program);
  })();
  function clear() {
    renderer.prelinked = null;
    for (const { program, vertex, fragment } of pending) {
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);
      gl.deleteProgram(program);
    }
    pending.clear();
  }
  return { ready, release: () => (pending.size ? setTimeout(clear, 45000) : clear()) };
}

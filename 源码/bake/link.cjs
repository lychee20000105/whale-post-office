// Check the pinned Three source before patching its linker.
module.exports = {
  name: "reuse-program",
  setup(builder) {
    builder.onLoad({ filter: /\/three\.module\.js$/ }, ({ path }) => {
      let source = require("node:fs").readFileSync(path, "utf8");
      // Avoid synchronous ANGLE sRGB sub-image conversion. Preserve format and mipmaps.
      const storage = "const useTexStorage = ( texture.isVideoTexture !== true );";
      if (!source.includes(storage)) throw Error("Check WebGL texture upload path");
      source = source.replace(
        storage,
        `const useTexStorage = texture.isVideoTexture !== true &&
        !(textureType===_gl.TEXTURE_2D && glInternalFormat===_gl.SRGB8_ALPHA8 &&
          image.width*image.height>=131072 && texture.mipmaps.length===0 && texture.source.dataReady)`
      );
      const inspect = "class WebGLRenderer {";
      const reflection =
        "cachedUniforms = new WebGLUniforms( gl, program );\n		cachedAttributes = fetchAttributeLocations( gl, program );";
      if (!source.includes(inspect) || !source.includes(reflection)) throw Error("Check WebGL reflection");
      source = source
        .replace(
          inspect,
          inspect +
            `
        inspectLayout(gl,program) {
          return {uniforms:new WebGLUniforms(gl,program),attributes:fetchAttributeLocations(gl,program)}
        }`
        )
        .replace(
          reflection,
          `
        const reflected = cached?.layout || renderer.inspectLayout(gl,program)
        cachedUniforms = reflected.uniforms
        cachedAttributes = reflected.attributes`
        );
      const create = "	const program = gl.createProgram();";
      const start = source.indexOf(create, source.indexOf("function WebGLProgram("));
      const from = source.indexOf("	const glVertexShader = WebGLShader(", start);
      const link = "	gl.linkProgram( program );";
      const to = source.indexOf(link, from);
      if (start < 0 || from <= start || to <= from)
        throw Error("Check WebGLProgram linker for this Three revision");
      const fallback = source.slice(from, to + link.length).replaceAll("const gl", "gl");
      return {
        contents:
          source.slice(0, start) +
          source.slice(start + create.length, from) +
          `
        const cached = parameters.index0AttributeName === undefined && !parameters.morphTargets &&
          renderer.prelinked?.(vertexGlsl,fragmentGlsl)
        const program = cached?.program || gl.createProgram()
        let glVertexShader, glFragmentShader
        if (cached) {
          glVertexShader=cached.vertex
          glFragmentShader=cached.fragment
        } else {
          ${fallback}
        }` +
          source.slice(to + link.length)
      };
    });
  }
};

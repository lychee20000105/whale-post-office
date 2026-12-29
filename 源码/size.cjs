// Source only. Compare a restored backup and this folder with the same version of this script.
const fs = require("node:fs");
const { join } = require("node:path");
const { parse } = require("acorn");
const { full } = require("acorn-walk");

const bytes = Buffer.byteLength;
const nonSpace = (text) => bytes(text.replace(/\s/g, ""));
const languages = /\.(?:[mc]?js|html|css|wat|cpp|glsl|wgsl|frag|vert|ts|py)$/;
function measure(root) {
  const sum = { files: 0, bytes: 0, nonSpace: 0, code: 0, jsTokens: 0, nodes: 0, statements: 0 };
  function script(source) {
    // Keep string and shader contents. Acorn skips JS comments without touching literals or URLs.
    const tree = parse(source, {
      ecmaVersion: "latest",
      sourceType: "module",
      onToken(token) {
        if (token.type.label === "eof") return;
        sum.jsTokens++;
        sum.code += nonSpace(source.slice(token.start, token.end));
      }
    });
    full(tree, (n) => {
      sum.nodes++;
      if (/(?:Statement|Declaration)$/.test(n.type)) sum.statements++;
    });
    return "";
  }
  for (const file of fs.readdirSync(root, { recursive: true })) {
    if (!languages.test(file) || file.split(/[\\/]/).includes("node_modules")) continue;
    let source = fs.readFileSync(join(root, file), "utf8");
    sum.files++;
    sum.bytes += bytes(source);
    sum.nonSpace += nonSpace(source);
    if (/\.[mc]?js$/.test(file)) script(source);
    else {
      if (file.endsWith(".html"))
        source = source.replace(
          /(<script\b[^>]*>)([\s\S]*?)(<\/script>)/gi,
          (_, open, js, close) => open + script(js) + close
        );
      if (file.endsWith(".wat")) source = source.replace(/;;[^\n]*/g, "");
      sum.code += nonSpace(source.replace(/<!--[\s\S]*?-->|\/\*[\s\S]*?\*\//g, ""));
    }
  }
  return sum;
}
const dirs = process.argv.slice(2);
if (!dirs.length) dirs.push(__dirname);
console.table(Object.fromEntries(dirs.map((root) => [root, measure(root)])));

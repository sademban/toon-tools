const esbuild = require("esbuild");

const production = process.argv.includes("--production");
const watch = process.argv.includes("--watch");

const options = {
  entryPoints: ["src/extension.ts"],
  bundle: true,
  platform: "node",
  format: "cjs",
  external: ["vscode"],
  sourcemap: !production,
  minify: production,
  outfile: "dist/extension.js",
  logLevel: "info"
};

async function main() {
  if (watch) {
    const context = await esbuild.context(options);
    await context.watch();
    console.log("Watching for changes...");
  } else {
    await esbuild.build(options);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

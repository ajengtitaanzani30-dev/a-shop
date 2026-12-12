const path = require("path");
const { compile, optimize, Features, Polyfills } = require("@tailwindcss/node");
const { Scanner } = require("@tailwindcss/oxide");
const postcss = require("postcss");

const plugin = () => {
  return {
    postcssPlugin: "ashop-tailwindcss-v4",
    async Once(root, { result }) {
      const inputCss = root.toString();
      if (!/@(import|reference|theme|variant|config|plugin|apply|tailwind)\b/.test(inputCss)) {
        return;
      }

      const from = result.opts.from || path.resolve(process.cwd(), "src/app/globals.css");
      const base = path.dirname(path.resolve(from));
      const isModule = from.endsWith(".module.css");
      const dependencies = [];

      const compiler = await compile(inputCss, {
        from,
        base,
        shouldRewriteUrls: true,
        onDependency: (dep) => {
          dependencies.push(dep);
        },
        polyfills: isModule ? Polyfills.All ^ Polyfills.AtProperty : Polyfills.All,
      });

      for (const dep of dependencies) {
        result.messages.push({
          type: "dependency",
          plugin: "ashop-tailwindcss-v4",
          file: path.resolve(dep),
          parent: from,
        });
      }

      if (compiler.features === Features.None) {
        return;
      }

      const sources = [
        ...(compiler.root === "none"
          ? []
          : compiler.root === null
          ? [{ base: process.cwd(), pattern: "**/*", negated: false }]
          : [{ ...compiler.root, negated: false }]),
        ...compiler.sources,
      ];

      const scanner = new Scanner({ sources });
      const candidates = [...scanner.scan()];

      for (const file of scanner.files) {
        const resolved = path.resolve(file);
        if (resolved !== path.resolve(from)) {
          result.messages.push({
            type: "dependency",
            plugin: "ashop-tailwindcss-v4",
            file: resolved,
            parent: from,
          });
        }
      }

      let compiledCss = compiler.build(candidates);
      if (process.env.NODE_ENV === "production") {
        compiledCss = optimize(compiledCss, { minify: true }).code;
      }

      const newRoot = postcss.parse(compiledCss, { from });
      root.removeAll();
      root.append(newRoot.nodes);
    },
  };
};

plugin.postcss = true;
module.exports = plugin;

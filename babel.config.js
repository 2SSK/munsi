export default function (api) {
  api.cache(true);
  
  // Detect if we're in a test environment
  const isTest = process.env.NODE_ENV === 'test' || process.env.JEST_WORKER_ID !== undefined;
  
  return {
    presets: [
      // Disable NativeWind during tests to avoid cssInterop Babel transformation issues
      isTest 
        ? "babel-preset-expo"
        : ["babel-preset-expo", {
            jsxImportSource: "nativewind",
            // zustand v5's ESM middleware (used by our stores) ships `import.meta.env`
            // and Metro serves the web bundle as a classic <script>, so without this
            // transform the whole bundle dies with "Cannot use 'import.meta' outside a module".
            // Scoped to web: native resolves zustand/middleware to its CJS build already.
            web: { unstable_transformImportMeta: true },
          }],
      // Only apply nativewind/babel in non-test environments
      ...(!isTest ? ["nativewind/babel"] : []),
    ],
    plugins: [
      [
        "module-resolver",
        {
          root: ["./src"],
          alias: {
            "@": "./src",
            "@/features": "./src/features",
            "@/shared": "./src/shared",
            "@/services": "./src/services",
            "@/providers": "./src/providers",
            "@/config": "./src/config",
          },
          extensions: [".ts", ".tsx", ".js", ".jsx", ".json"],
        },
      ],
    ],
  };
}

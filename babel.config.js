export default function (api) {
  api.cache(true);
  
  // Detect if we're in a test environment
  const isTest = process.env.NODE_ENV === 'test' || process.env.JEST_WORKER_ID !== undefined;
  
  return {
    presets: [
      // Disable NativeWind during tests to avoid cssInterop Babel transformation issues
      isTest 
        ? "babel-preset-expo"
        : ["babel-preset-expo", { jsxImportSource: "nativewind" }],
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

/** @type {import('next').NextConfig} */
const nextConfig = {
  /* config options here */
  reactCompiler: true,

  logging: {
    // Defaults to 'warn', which mirrors browser warnings *and* errors into the
    // dev terminal. 'error' keeps real browser errors in the terminal and leaves
    // warnings in the browser console, rather than silencing the channel
    // entirely (false).
    browserToTerminal: "error",
  },
};

export default nextConfig;

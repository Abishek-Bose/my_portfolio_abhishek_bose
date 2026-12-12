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

  // Short link to the resume. The path must match siteConfig.resumeUrl.
  async redirects() {
    return [{ source: "/resume", destination: "/files/Abishek_Bose_Full_Stack_Developer.pdf", permanent: false }];
  },
};

export default nextConfig;

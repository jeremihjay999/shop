/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'fecy.co.ke' },
      { protocol: 'https', hostname: '**.fecy.co.ke' },
    ],
  },
  // Tell webpack that these Node.js modules are server-side only
  // and should never be bundled into client-side code
  webpack: (config, { isServer }) => {
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        dns:        false,
        net:        false,
        tls:        false,
        fs:         false,
        child_process: false,
      }
    }
    return config
  },
}

export default nextConfig

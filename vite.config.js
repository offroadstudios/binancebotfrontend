import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [
    react({
      // Enable Fast Refresh for better HMR
      fastRefresh: true,
    }),
  ],
  base: '/go/', // Set base path for /go route
  server: {
    port: 5173,
    host: '0.0.0.0', // Listen on all interfaces for remote access
    https: false, // Enable HTTPS for SpeechRecognition
    strictPort: true,
    hmr: {
      // Use the same host as the page to support remote access
      // When accessed via IP (e.g., 20.205.111.80), HMR will use that IP
      protocol: 'ws',
      host: 'localhost', // Always use localhost for HMR (backend proxy handles external access)
      port: 5173,
      overlay: true, // Show error overlay
      clientPort: 5173, // Explicitly set client port
    },
    watch: {
      usePolling: false, // Use native file system events (faster and more reliable)
      // Only use polling if native events don't work (e.g., in Docker/remote)
      // interval: 1000, // Check every 1 second if polling is needed
    },
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        secure: false,
      },
      '/socket.io': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        ws: true,
        secure: false,
      },
      '/docs': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        secure: false,
      },
      '/logs': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        secure: false,
      },
    },
    // Add middleware to catch and handle URI errors gracefully
    middlewareMode: false,
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom'],
          socket: ['socket.io-client'],
          query: ['@tanstack/react-query'],
        },
      },
    },
    chunkSizeWarningLimit: 1000,
  },
  optimizeDeps: {
    include: ['react', 'react-dom', 'socket.io-client', '@tanstack/react-query'],
  },
  define: {
    global: 'globalThis',
  },
});

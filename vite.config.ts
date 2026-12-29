import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function salroGatePlugin(): Plugin {
  const enableGate = process.env.VITE_ENABLE_SALRO_GATE === 'true';
  return {
    name: 'salro-gate-inject',
    transformIndexHtml(html) {
      if (!enableGate) return html;
      return html.replace(
        '</head>',
        '  <script src="./gate.js"></script>\n</head>',
      );
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), salroGatePlugin()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
  },
});

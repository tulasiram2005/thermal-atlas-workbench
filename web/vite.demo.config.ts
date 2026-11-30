import {defineConfig} from 'vite';
export default defineConfig({worker:{format:'es',rollupOptions:{output:{entryFileNames:'assets/clamp-cad-worker-[hash].js'}}},build:{outDir:'dist-demo',rollupOptions:{input:['demo.html','clamp.html']}}});

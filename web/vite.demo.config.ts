import {defineConfig} from 'vite';
export default defineConfig({worker:{format:'es'},build:{outDir:'dist-demo',rollupOptions:{input:['demo.html','clamp.html']}}});

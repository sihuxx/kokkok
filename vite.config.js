import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// 로컬 개발 중에도 /api/analyze 를 Vercel 함수와 똑같이 쓰기 위한 미들웨어
function localApi() {
  return {
    name: 'kokkok-local-api',
    configureServer(server) {
      server.middlewares.use('/api/analyze', async (req, res) => {
        let raw = '';
        for await (const chunk of req) raw += chunk;
        try {
          req.body = raw ? JSON.parse(raw) : {};
        } catch {
          req.body = {};
        }
        res.status = (code) => {
          res.statusCode = code;
          return res;
        };
        res.json = (data) => {
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify(data));
        };
        const mod = await server.ssrLoadModule('/api/analyze.js');
        await mod.default(req, res);
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  // .env 의 GEMINI_API_KEY 를 로컬 API에서 읽을 수 있게 process.env 로 넘김
  const env = loadEnv(mode, process.cwd(), '');
  for (const key of ['AI_PROVIDER', 'OPENAI_API_KEY', 'OPENAI_MODEL', 'OPENROUTER_API_KEY', 'OPENROUTER_MODEL', 'GEMINI_API_KEY', 'GEMINI_MODEL']) {
    if (env[key] && !process.env[key]) process.env[key] = env[key];
  }
  return {
    plugins: [react(), localApi()],
  };
});

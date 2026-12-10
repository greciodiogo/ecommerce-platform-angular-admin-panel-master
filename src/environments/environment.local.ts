// Desenvolvimento local contra a API de STAGING, via proxy do ng serve (proxy.local.json).
// O proxy evita o CORS: o browser só fala com localhost:4200.
// Uso: npm run start:local
export const environment = {
  production: false,
  apiUrl: '/__api',
  demo: false,
};

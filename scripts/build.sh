#!/bin/sh
# Build do Admin. Produção: igual a antes (ng build).
# Previews da Vercel (VERCEL_ENV=preview): troca as URLs de produção pelas de staging no bundle gerado.
set -e

# Versão automática: data (hora de Luanda) · commit. Fica no bundle e em /version.json (aviso de versão nova).
COMMIT_FULL="${VERCEL_GIT_COMMIT_SHA:-$(git rev-parse HEAD 2>/dev/null || echo local)}"
COMMIT=$(printf '%s' "$COMMIT_FULL" | cut -c1-7)
VERSION=$(TZ=Africa/Luanda date +%Y.%m.%d)
BUILT_AT=$(date -u +%Y-%m-%dT%H:%M:%SZ)
cat > src/environments/build-info.ts <<TS
// Gerado em cada build por scripts/build.sh (não editar à mão).
export const BUILD_INFO = {
  version: '${VERSION}',
  commit: '${COMMIT}',
  builtAt: '${BUILT_AT}',
};
TS
echo "[build] versão ${VERSION} · ${COMMIT}"

npx ng build
OUT=dist/ecommerce-platform-angular-admin-panel
printf '{"version":"%s","commit":"%s","builtAt":"%s"}\n' "$VERSION" "$COMMIT" "$BUILT_AT" > "$OUT/version.json"

if [ "$VERCEL_ENV" = "preview" ]; then
  API_STAGING="${STAGING_API_URL:-https://staging-api.encontrarshopping.com}"
  PORTAL_STAGING="${STAGING_PORTAL_API_URL:-https://staging-portal-api.encontrarshopping.com}"
  for f in $(grep -rl "encontrarshopping.com" $OUT --include=*.js); do
    sed -i.bak -e "s#https://portal-api.encontrarshopping.com#${PORTAL_STAGING}#g" -e "s#https://api.encontrarshopping.com#${API_STAGING}#g" "$f" && rm -f "$f.bak"
  done
  # staging não indexável
  printf 'User-agent: *\nDisallow: /\n' > $OUT/robots.txt
  echo "[build] URLs trocadas para staging: $API_STAGING | $PORTAL_STAGING"
fi

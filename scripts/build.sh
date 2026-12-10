#!/bin/sh
# Build do Admin. Produção: igual a antes (ng build).
# Previews da Vercel (VERCEL_ENV=preview): troca as URLs de produção pelas de staging no bundle gerado.
set -e
npx ng build
if [ "$VERCEL_ENV" = "preview" ]; then
  API_STAGING="${STAGING_API_URL:-https://staging-api.encontrarshopping.com}"
  PORTAL_STAGING="${STAGING_PORTAL_API_URL:-https://staging-portal-api.encontrarshopping.com}"
  for f in $(grep -rl "encontrarshopping.com" dist/ecommerce-platform-angular-admin-panel --include=*.js); do
    sed -i.bak -e "s#https://portal-api.encontrarshopping.com#${PORTAL_STAGING}#g" -e "s#https://api.encontrarshopping.com#${API_STAGING}#g" "$f" && rm -f "$f.bak"
  done
  # staging não indexável
  printf 'User-agent: *\nDisallow: /\n' > dist/ecommerce-platform-angular-admin-panel/robots.txt
  echo "[build] URLs trocadas para staging: $API_STAGING | $PORTAL_STAGING"
fi

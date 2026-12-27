#!/usr/bin/env bash
# Chequeo de salud del piloto MiFiado: app, API y panel deben responder.
set -u
fail=0
check() {
  local name="$1" url="$2" expect="$3"
  local code
  code=$(curl -s -o /dev/null -m 20 -w "%{http_code}" "$url" || echo 000)
  if [ "$code" = "$expect" ]; then echo "OK   $name -> $code ($url)";
  else echo "FALLA $name -> $code (esperado $expect) $url"; fail=1; fi
}
check "App tendero"     "https://mifiado.pages.dev/" 200
check "Panel admin"     "https://mifiado.pages.dev/admin" 200
check "API health"      "https://mifiado-api.ryanknight0926.workers.dev/" 200
check "API sin sesión"  "https://mifiado-api.ryanknight0926.workers.dev/me" 401
exit $fail

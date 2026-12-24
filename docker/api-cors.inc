# Included by every proxied location in api-nginx.conf (mounted at
# /etc/nginx/cors.inc). nginx does not inherit add_header into a location that
# sets its own, so the two server-level headers are repeated here.
add_header Strict-Transport-Security "max-age=63072000; includeSubDomains" always;
add_header X-Content-Type-Options "nosniff" always;
# $cors_origin is empty for an origin not in the map; nginx then sends no header.
add_header Access-Control-Allow-Origin $cors_origin always;
add_header Vary Origin always;
add_header Access-Control-Allow-Methods "GET, POST, PUT, PATCH, DELETE, OPTIONS" always;
add_header Access-Control-Allow-Headers "authorization, apikey, content-type, prefer, accept-profile, content-profile, range, x-client-info, x-supabase-api-version" always;
add_header Access-Control-Expose-Headers "content-range, x-supabase-api-version" always;
if ($request_method = OPTIONS) { return 204; }

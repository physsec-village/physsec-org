# Nginx reverse proxy

These files keep the site's reverse-proxy behavior under version control while
leaving certificates, private keys, and host-specific provisioning outside the
repository.

Both virtual hosts proxy to an `upstream` block whose single `server` line
lives in an include under `/etc/nginx/psv-upstreams/`. `deploy/deploy.sh`
rewrites that include to point at the active blue/green colour and reloads
nginx; see [`../README.md`](../README.md).

The production virtual host (`physsec.org.conf`) assumes:

- the colours listen only on `127.0.0.1:8080` (blue) and `127.0.0.1:8082`
  (green), and the active one is named in
  `/etc/nginx/psv-upstreams/production.conf`;
- the certificate and key exist at `/etc/nginx/host-certs/physsec.org.cert.pem`
  and `/etc/nginx/host-certs/physsec.org.key.pem`, covering `physsec.org` and
  `www.physsec.org`; and
- the distribution uses the conventional `/etc/nginx/sites-available` and
  `/etc/nginx/sites-enabled` layout.

The dev virtual host (`dev.physsec.org.conf`) assumes the same, with colours on
`127.0.0.1:8081` and `127.0.0.1:8083`, the include
`/etc/nginx/psv-upstreams/dev.conf`, and the certificate at
`/etc/nginx/host-certs/dev.physsec.org.{cert,key}.pem`.

Production and dev are provisioned by the `physsec-village/physsec-oci`
`ansible/roles/website` role, which installs these files from the production
checkout, along with the certificates and upstream includes, and reloads
nginx. After changing them, re-run that playbook rather than installing them
by hand; a later playbook run would overwrite manual edits.

On a host that role does not manage, adapt the paths if the host differs,
then install and validate them with:

```bash
# The deploy account must own the include so deploy.sh can rewrite it.
sudo install -d -m 0755 -o psv-deploy -g psv-deploy /etc/nginx/psv-upstreams
echo 'server 127.0.0.1:8080;' | sudo -u psv-deploy tee /etc/nginx/psv-upstreams/production.conf
sudo install -D -m 0644 deploy/nginx/security-headers.conf \
  /etc/nginx/snippets/physsec-security-headers.conf
sudo install -D -m 0644 deploy/nginx/physsec.org.conf \
  /etc/nginx/sites-available/physsec-org.conf
sudo ln -sfn /etc/nginx/sites-available/physsec-org.conf \
  /etc/nginx/sites-enabled/physsec-org.conf
sudo nginx -t
sudo systemctl reload nginx
```

Run the reload only after `nginx -t` succeeds. Remove or disable any older
virtual host that claims these domain names so nginx does not select an
unexpected server block.

The production virtual host redirects HTTP and `www.physsec.org` requests to
the canonical `https://physsec.org` origin. It proxies the apex domain to the
`psv_production` upstream, the loopback port on which Compose publishes the
active colour. It also replaces `X-Forwarded-For` with the visitor address
(see below) instead of using `$proxy_add_x_forwarded_for`. That difference is
intentional: the app trusts nginx's forwarded address for rate limiting and
Turnstile siteverify, so nginx must discard any client-supplied forwarding
chain.

The dev virtual host redirects HTTP to `https://dev.physsec.org`, proxies to
the `psv_dev` upstream, sends `X-Robots-Tag: noindex, nofollow`, and serves a
disallow-all `robots.txt`.

## Cloudflare authenticated origin pulls

Both domains are proxied through Cloudflare, so nginx's TCP peer is a
Cloudflare edge, not the visitor. Every HTTPS server block sets
`ssl_verify_client on` with
`ssl_client_certificate /etc/nginx/host-certs/cloudflare-origin-pull-ca.pem`, so
nginx answers `400` to any request whose client did not present a certificate
signed by our own origin-pull CA, before anything reaches the app. Only Cloudflare holds that certificate, so for a verified
connection nginx forwards `CF-Connecting-IP` as `X-Real-IP` and
`X-Forwarded-For`; the `map` at the top of each vhost falls back to
`$remote_addr` for anything else. There is no list of Cloudflare IP ranges to
keep current, and nobody can reach the origin directly around Cloudflare.

This uses **zone-level** authenticated origin pulls with our own certificate.
Do not use Cloudflare's global origin-pull certificate: it is shared by every
Cloudflare account, so anyone could point their own zone at this origin and
pass verification with a forged `CF-Connecting-IP`.

The origin only needs the CA certificate, which is public. The CA key and the
client key stay out of the repository and off the web host; the client key is
uploaded to Cloudflare only. The `physsec-oci` `website` role installs the CA
certificate with the other host certificates.

### Creating the certificates

```bash
# Origin-pull CA. Keep ca.key offline; it is only needed to issue client certs.
openssl req -x509 -newkey rsa:4096 -sha256 -nodes -days 3650 \
  -subj "/CN=physsec.org Cloudflare origin-pull CA" \
  -keyout ca.key -out cloudflare-origin-pull-ca.pem

# Client (leaf) certificate that Cloudflare presents to the origin.
openssl req -newkey rsa:2048 -sha256 -nodes \
  -subj "/CN=Cloudflare origin pull for physsec.org" \
  -keyout client.key -out client.csr
printf 'basicConstraints=CA:FALSE\nkeyUsage=digitalSignature,keyEncipherment\nextendedKeyUsage=clientAuth\n' > client.ext
openssl x509 -req -sha256 -days 730 -in client.csr \
  -CA cloudflare-origin-pull-ca.pem -CAkey ca.key -CAcreateserial \
  -extfile client.ext -out client.pem
```

### Rolling it out

Order matters: once nginx requires the certificate, every request that
Cloudflare sends without it fails. Authenticated origin pulls only apply to
HTTPS connections from Cloudflare, so the zone's SSL/TLS mode must be Full or
Full (strict).

1. Upload `client.pem` and `client.key` as the zone-level certificate for the
   `physsec.org` zone (dashboard: SSL/TLS, Origin Server, Authenticated Origin
   Pulls, Zone-level; or `POST /zones/{zone_id}/origin_tls_client_auth`).
2. Turn zone-level authenticated origin pulls on (the Zone-level toggle, or
   `PUT /zones/{zone_id}/origin_tls_client_auth/settings` with
   `{"enabled": true}`). Cloudflare then presents the certificate; nginx
   ignores it until it asks for one, so this step changes nothing yet.
3. Set up a Cloudflare notification for the zone-level authenticated origin
   pull certificate expiring (Notifications, Add). Cloudflare does not warn
   about it otherwise.
4. Confirm Cloudflare presents the certificate before nginx requires it. On
   the web host, install the CA at
   `/etc/nginx/host-certs/cloudflare-origin-pull-ca.pem` and temporarily edit
   each live vhost: add
   `ssl_client_certificate /etc/nginx/host-certs/cloudflare-origin-pull-ca.pem;`,
   `ssl_verify_client optional;` and
   `add_header X-Origin-Pull $ssl_client_verify always;` to every HTTPS server
   block, then `sudo nginx -t && sudo systemctl reload nginx`. Through
   Cloudflare, an uncached request such as
   `curl -sI "https://physsec.org/?origin-pull=$RANDOM"` (and the same for
   `dev.physsec.org`) must show `x-origin-pull: SUCCESS`. Cloudflare may take
   a few minutes to start presenting the certificate.
5. Add `cloudflare-origin-pull-ca.pem` to the `physsec-oci` `website` role and
   re-run it. It installs the CA and these vhosts, which replaces the
   temporary edits and enforces the certificate.
6. Check: the site and both forms work through Cloudflare, and a request
   straight to the origin is refused, e.g.
   `curl -sk --resolve physsec.org:443:<origin-ip> https://physsec.org/`
   returns `400 No required SSL certificate was sent`.

To roll back, re-run the role with the previous vhosts. Turning zone-level
pulls off in Cloudflare alone does not help, because nginx would still require
the certificate.

### Renewing the client certificate

The client certificate expires after 730 days. Nginx drops every request once
it does; the notification from step 3 of the rollout warns ahead of time. Issue a new client
certificate from the same CA (the second half of the commands above), upload
it, wait until Cloudflare shows it as active, then delete the old one. The
origin does not change, because it trusts the CA rather than the client
certificate. The CA itself lasts ten years; replacing it means installing the
new CA on the origin (a file may hold both CAs during the switch) before
uploading a client certificate it signed.

## Content Security Policy rollout

The CSP is intentionally `Report-Only` for launch. The current templates use
inline CSS and JavaScript and load Google Fonts, Font Awesome from cdnjs, and
Cloudflare Turnstile. Test every route and both forms while checking browser CSP
violations. Once inline code has been moved to static files (or protected with
nonces), remove the corresponding `unsafe-inline` allowances and change the
header name to `Content-Security-Policy`.

HSTS is enabled for the apex domain without `includeSubDomains`; that avoids
committing unrelated subdomains to HTTPS. Add it only after confirming every
subdomain supports HTTPS.

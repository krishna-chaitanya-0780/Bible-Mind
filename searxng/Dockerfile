FROM searxng/searxng:latest

COPY settings.yml /etc/searxng/settings.yml.tmpl

ENV SEARXNG_SETTINGS_PATH=/etc/searxng/settings.yml
EXPOSE 8080
ENTRYPOINT ["sh", "-c", "SECRET=\"${SEARXNG_SECRET:-$(head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \\n')}\"; sed \"s/__SEARXNG_RUNTIME_SECRET__/${SECRET}/g\" /etc/searxng/settings.yml.tmpl > /etc/searxng/settings.yml; export SEARXNG_SECRET=\"$SECRET\"; exec /usr/local/searxng/entrypoint.sh"]

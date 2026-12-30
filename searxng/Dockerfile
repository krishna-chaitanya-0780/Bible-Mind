FROM searxng/searxng:latest

COPY settings.yml /etc/searxng/settings.yml

# Generate an ephemeral CSPRNG secret if SEARXNG_SECRET is not provided by the host
ENV SEARXNG_SETTINGS_PATH=/etc/searxng/settings.yml
EXPOSE 8080
CMD sh -c 'export SEARXNG_SECRET="${SEARXNG_SECRET:-$(head -c 32 /dev/urandom | od -An -tx1 | tr -d " \n")}"; exec /usr/local/searxng/entrypoint.sh'

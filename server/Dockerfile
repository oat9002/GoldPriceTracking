# Use the official image as a parent image.
FROM oven/bun:1.3-alpine

# Install curl
RUN apk --no-cache add curl

# Set the working directory.
WORKDIR /usr/src/app

# Copy the file from your host to your current location.
COPY . .

# Run the command inside your image filesystem.
RUN bun install --frozen-lockfile --production

# Run as the unprivileged bun user; the logger writes to /var/log/app-logging.
RUN mkdir -p /var/log/app-logging && chown -R bun:bun /var/log/app-logging
USER bun

# Inform Docker that the container is listening on the specified port at runtime.
EXPOSE 4000

# Run the specified command within the container.
CMD [ "bun", "run", "start" ]

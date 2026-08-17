pipeline {
  agent any
  options {
    timestamps()
    skipDefaultCheckout(true)
  }

  environment {
    APP_NAME       = "underverse"
    IMAGE_TAG      = "latest"
    DOCKER_IMAGE   = "${APP_NAME}:${IMAGE_TAG}"
    DEPLOY_PORT    = "3007"
    CONTAINER_NAME = "${APP_NAME}"
    DOCKER_NETWORK = "${APP_NAME}-net"
  }

  stages {
    stage('Checkout') {
      steps {
        retry(3) {
          timeout(time: 30, unit: 'MINUTES') {
            // The repository contains large source sticker PNGs that are not
            // needed by the documentation image. Fetch blobs lazily and only
            // materialize the paths required by this deployment. Keep the Git
            // object database between builds so later checkouts are incremental.
            withCredentials([gitUsernamePassword(
              credentialsId: 'bachtv_github',
              gitToolName: 'Default'
            )]) {
              sh '''
                set -eu

                if [ ! -d .git ]; then
                  git init .
                else
                  # Remove generated/untracked files while preserving .git and
                  # its downloaded objects from the previous successful build.
                  git reset --hard HEAD
                  git clean -fdx
                fi

                if git remote get-url origin >/dev/null 2>&1; then
                  git remote set-url origin https://github.com/faker6996/underverse.git
                else
                  git remote add origin https://github.com/faker6996/underverse.git
                fi
                # GitHub's HTTP/2 connection has intermittently reset while
                # the partial clone downloads blobs during checkout.
                git config http.version HTTP/1.1
                # Jenkins owns workspace cleanup; background auto-packing only
                # delays retry handling after an interrupted network request.
                git config gc.auto 0
                git config remote.origin.promisor true
                git config remote.origin.partialclonefilter blob:none

                git sparse-checkout init --no-cone
                git sparse-checkout set --no-cone \
                  '/*' \
                  '!/output/' \
                  '!/packages/underverse/stickers/' \
                  '!/public/music/*.mp3'

                git -c protocol.version=2 fetch \
                  --depth=1 \
                  --no-tags \
                  --filter=blob:none \
                  origin main
                GIT_LFS_SKIP_SMUDGE=1 git checkout -B main FETCH_HEAD
              '''
            }
          }
        }
      }
    }

    stage('Build Docker Image') {
      steps {
        script {
          sh "docker build -t ${DOCKER_IMAGE} ."
        }
      }
    }

    stage('Validate Pro Configuration') {
      steps {
        withCredentials([file(
          credentialsId: 'underverse_pro_env',
          variable: 'PRO_ENV_FILE'
        )]) {
          sh '''
            set -eu
            test -s "$PRO_ENV_FILE"

            docker run --rm \
              --env-file "$PRO_ENV_FILE" \
              "$DOCKER_IMAGE" \
              node -e '
                const required = [
                  "PRO_DATABASE_URL",
                  "PRO_LICENSE_SIGNING_SECRET",
                  "PRO_PUBLIC_APP_URL",
                  "PRO_RATE_LIMIT_PEPPER",
                  "STRIPE_PRO_PRICE_ID",
                  "STRIPE_PRO_WEBHOOK_SECRET",
                  "STRIPE_SECRET_KEY",
                ];
                const missing = required.filter((name) => !process.env[name]?.trim());
                if (missing.length > 0) {
                  throw new Error(`Missing required Pro variables: ${missing.join(", ")}`);
                }
                for (const name of ["PRO_LICENSE_SIGNING_SECRET", "PRO_RATE_LIMIT_PEPPER"]) {
                  if (process.env[name].trim().length < 32) {
                    throw new Error(`${name} must contain at least 32 characters.`);
                  }
                }
                const databaseUrl = new URL(process.env.PRO_DATABASE_URL);
                if (!["postgres:", "postgresql:"].includes(databaseUrl.protocol)) {
                  throw new Error("PRO_DATABASE_URL must use postgres or postgresql.");
                }
                if (["127.0.0.1", "localhost", "::1"].includes(databaseUrl.hostname)) {
                  throw new Error(
                    "PRO_DATABASE_URL cannot use loopback from the application container; " +
                    "use a reachable database hostname or host.docker.internal.",
                  );
                }
                const publicUrl = new URL(process.env.PRO_PUBLIC_APP_URL);
                if (publicUrl.protocol !== "https:" && publicUrl.hostname !== "localhost") {
                  throw new Error("PRO_PUBLIC_APP_URL must use HTTPS outside localhost.");
                }
                console.log("Pro deployment configuration verified.");
              '
          '''
        }
      }
    }

    stage('Migrate Pro Database') {
      steps {
        withCredentials([file(
          credentialsId: 'underverse_pro_env',
          variable: 'PRO_ENV_FILE'
        )]) {
          sh '''
            set -eu

            docker network inspect "$DOCKER_NETWORK" >/dev/null

            # Run forward migrations before replacing the healthy container.
            # The migration runner uses an advisory lock and records applied
            # files, so retries and concurrent deploys are safe.
            docker run --rm \
              --network "$DOCKER_NETWORK" \
              --add-host host.docker.internal:host-gateway \
              --env-file "$PRO_ENV_FILE" \
              "$DOCKER_IMAGE" \
              node scripts/migrate-pro-database.mjs
          '''
        }
      }
    }

    stage('Deploy') {
      steps {
        withCredentials([file(
          credentialsId: 'underverse_pro_env',
          variable: 'PRO_ENV_FILE'
        )]) {
          sh '''
            set -eu
            docker stop "$CONTAINER_NAME" || true
            docker rm "$CONTAINER_NAME" || true
            docker run -d \
              --name "$CONTAINER_NAME" \
              --restart unless-stopped \
              --network "$DOCKER_NETWORK" \
              --add-host host.docker.internal:host-gateway \
              --env-file "$PRO_ENV_FILE" \
              -p "$DEPLOY_PORT":3000 \
              -e NODE_ENV=production \
              -e NEXT_TELEMETRY_DISABLED=1 \
              "$DOCKER_IMAGE"
          '''
        }
      }
    }

    stage('Healthcheck') {
      steps {
        sh """
          set -e
          echo "Waiting for application to start..."
          for i in \$(seq 1 30); do
            if command -v curl >/dev/null 2>&1; then
              if curl -fsS "http://127.0.0.1:${DEPLOY_PORT}/" >/dev/null; then
                echo "✅ Application is healthy!"
                exit 0
              fi
            else
              if wget -qO- "http://127.0.0.1:${DEPLOY_PORT}/" >/dev/null; then
                echo "✅ Application is healthy!"
                exit 0
              fi
            fi
            echo "Attempt \$i/30 - waiting..."
            sleep 2
          done
          echo "❌ Healthcheck failed for ${CONTAINER_NAME}"
          docker logs --tail=200 ${CONTAINER_NAME} || true
          exit 1
        """
      }
    }

    stage('Cleanup') {
      steps {
        sh """
          echo "🧹 Cleaning up old images..."
          docker image prune -f || true
        """
      }
    }
  }

  post {
    success {
      echo "✅ Deployment successful! App running at http://192.168.210.100:${DEPLOY_PORT}"
    }
    failure {
      echo "❌ Deployment failed!"
      sh "docker logs --tail=100 ${CONTAINER_NAME} || true"
    }
  }
}

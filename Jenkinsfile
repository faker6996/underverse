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

    stage('Deploy') {
      steps {
        sh '''
          set -eu
          docker stop "$CONTAINER_NAME" || true
          docker rm "$CONTAINER_NAME" || true
          docker run -d \
            --name "$CONTAINER_NAME" \
            --restart unless-stopped \
            --network "$DOCKER_NETWORK" \
            -p "$DEPLOY_PORT":3000 \
            -e NODE_ENV=production \
            -e NEXT_TELEMETRY_DISABLED=1 \
            "$DOCKER_IMAGE"
        '''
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

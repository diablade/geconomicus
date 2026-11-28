pipeline {
    agent {
        label 'gecoovh'
    }
    options {
        skipDefaultCheckout()
    }
    parameters {
        string(name: 'branch', defaultValue: 'master', description: 'the branch to checkout')
    }
    stages {
        stage('Checkout') {
            steps {
                checkout([
                    $class: 'GitSCM',
                    branches: [[name: "refs/heads/${params.branch}"]],
                    userRemoteConfigs: [[url: 'https://github.com/diablade/geconomicus.git']]
                ])
            }
        }
        stage('BuildShared') {
            steps {
                dir('shared') {
                    sh 'npm install'
                    sh 'npm run build'
                }
            }
        }
        stage('Deploy') {
            steps {
                withCredentials([file(credentialsId: 'QaGeco.env', variable: 'QA_ENV_FILE')]) {
                    sh '''
                        umask 077
                        grep -v '^GECO_VERSION=' "$QA_ENV_FILE" > .env
                        grep '^GECO_VERSION=' back/.env >> .env
                    '''
                }
                sh 'echo "Version déployée:" && grep GECO_VERSION .env'
                sh 'docker compose -p geco-qa -f geco-qa.yaml build'
                sh 'docker compose -p geco-qa -f geco-qa.yaml down --remove-orphans'
                sh 'docker compose -p geco-qa -f geco-qa.yaml up -d'
                sh 'docker compose -p geco-qa -f geco-qa.yaml --profile admin create mongo-express'
            }
        }
    }
    post {
        success {
            sh '''
                VERSION=$(grep '^GECO_VERSION=' back/.env | cut -d= -f2)
                docker images geco-api-qa --format '{{.Repository}}:{{.Tag}}' | grep -vxF "geco-api-qa:${VERSION}" | xargs -r docker rmi || true
            '''
        }
        always {
            sh 'rm -f .env'
            sh 'docker image prune -f && docker builder prune -f'
        }
    }
}

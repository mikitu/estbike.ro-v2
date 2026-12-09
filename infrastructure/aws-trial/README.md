# EST BIKE AWS trial

This CloudFormation stack runs the NestJS API on ECS Fargate in Stockholm, the assigned region for the EST BIKE AWS Free Plan project. It creates a private RDS PostgreSQL instance and a private Redis-compatible ElastiCache Serverless cache using Valkey. API Gateway forwards requests to Fargate through a VPC link and Cloud Map. Vercel can use the generated HTTPS endpoint for previews.

The CloudFormation stack, ECS cluster and RDS instance are named `estbike`. The ECS service, ECR repository, HTTP API and VPC link are named `estbike-api`. The ECS execution role is `estbike-api-execution`, CloudWatch logs are written to `/ecs/estbike-api`, and the cache is named `estbike-valkey`. The private DNS namespace is `estbike.internal`.

Use an isolated AWS Free Plan account and trial data. The `estbike-api-task` role reads the database's managed secret at startup. The image applies PostgreSQL migrations before starting NestJS. The API receives the TLS cache endpoint as `REDIS_URL`. No application workflow uses the cache yet.

Build a Linux ARM64 image for Fargate from any working directory by passing an image tag to `build-api.sh`. The default local tag is `estbike-api:local`.

To apply migrations before serving traffic, deploy the image with `DesiredCount=0`, then run a one-off Fargate task with the service's task definition and network configuration. Override the API container command to `node dist/migrate.js`. After the migration task exits successfully, set `DesiredCount=1` in the deploy for the release image.

## Deploy

Set `AWS_PROFILE` to the dedicated trial profile. Verify the AWS account ID against the intended account and check for an active Free Plan with a positive credit balance before deploying.

```sh
export AWS_REGION=eu-north-1
aws sts get-caller-identity
aws freetier get-account-plan-state --region us-east-1
```

From the repository root, create the infrastructure and ECR repository.

```sh
aws cloudformation deploy \
  --stack-name estbike \
  --template-file infrastructure/aws-trial/stack.yaml \
  --capabilities CAPABILITY_NAMED_IAM

repo=$(aws cloudformation describe-stacks --stack-name estbike \
  --query "Stacks[0].Outputs[?OutputKey=='RepositoryUri'].OutputValue | [0]" --output text)
tag=$(date -u +%Y%m%dT%H%M%SZ)

aws ecr get-login-password | docker login --username AWS --password-stdin "${repo%%/*}"
./infrastructure/aws-trial/build-api.sh "$repo:$tag"
docker push "$repo:$tag"

aws cloudformation deploy \
  --stack-name estbike \
  --template-file infrastructure/aws-trial/stack.yaml \
  --capabilities CAPABILITY_NAMED_IAM \
  --parameter-overrides "ImageTag=$tag"
```

Read the endpoint from the stack and check database readiness.

```sh
endpoint=$(aws cloudformation describe-stacks --stack-name estbike \
  --query "Stacks[0].Outputs[?OutputKey=='ApiEndpoint'].OutputValue | [0]" --output text)
curl --fail-with-body "$endpoint/health/ready"
```

Set `ESTBIKE_API_BASE_URL` to that endpoint in the Vercel Preview environment for each frontend. If a preview calls the API directly from the browser, pass its exact origin in the stack's `PublicOrigins` parameter. For those previews, include all approved origins as a comma-separated list.

KM0 calls the API from the Vercel server. To enable administrator login, use the optional email parameters and provision the staff account on the migrated database. The SMTP and bridge credentials are injected from a dedicated Secrets Manager secret. [KM0 Vercel and AWS setup](../../docs/km0/authentication.md)

Scaling ECS to zero stops the task. RDS can be stopped separately and restarts automatically after seven days. ElastiCache Serverless continues to use credits while it exists. Stack deletion retains an RDS snapshot, the ECR repository and the CloudWatch log group.

## Trial operations backlog

- [ ] Add a nightly shutdown and morning startup schedule for the trial stack. At night, scale the ECS service to zero and stop RDS. In the morning, start RDS, wait until it is available, restore the ECS task count to one, and verify `/health/ready`.
- [ ] Confirm the schedule and time zone before enabling it. Verify a full shutdown and startup cycle, including a manual override for late testing and the ongoing Valkey cost while ECS and RDS are stopped.

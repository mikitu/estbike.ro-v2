#!/bin/sh
set -eu
awslocal s3api head-bucket --bucket estbike-media-dev 2>/dev/null || awslocal s3 mb s3://estbike-media-dev --region eu-central-1
awslocal s3api put-bucket-cors --bucket estbike-media-dev --cors-configuration '{"CORSRules":[{"AllowedOrigins":["http://127.0.0.1:3013","http://localhost:3013","http://127.0.0.1:3001","http://localhost:3001"],"AllowedMethods":["POST"],"AllowedHeaders":["*"],"MaxAgeSeconds":300}]}'
awslocal s3api put-bucket-lifecycle-configuration --bucket estbike-media-dev --lifecycle-configuration '{"Rules":[{"ID":"expire-pending","Status":"Enabled","Filter":{"Prefix":"pending/"},"Expiration":{"Days":1}}]}'

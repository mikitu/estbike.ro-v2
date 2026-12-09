# Target architecture

Maintain one NestJS deployable and separate transport, workflows and persistence by domain. Introduce packages when two consumers share a concrete contract. Keep one PostgreSQL database with explicit table ownership. Add a separately deployed worker only when scheduled jobs or sustained workloads justify it.

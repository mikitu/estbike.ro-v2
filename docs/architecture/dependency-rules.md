# Dependency rules

Controllers depend on application services, and application services coordinate domain logic and persistence. Repositories own table reads and writes. Expose explicit application interfaces across domains. Catalogue and customer entities retain stable identifiers. Adapters translate provider data at the integration boundary. Keep shared code limited to reusable contracts and infrastructure.

CREATE TABLE IF NOT EXISTS website_preparations (
  account_id uuid NOT NULL REFERENCES website_accounts(id) ON DELETE CASCADE,
  article_id uuid NOT NULL REFERENCES adventure_articles(id),
  checklist_id uuid NOT NULL,
  revision integer NOT NULL,
  version uuid NOT NULL DEFAULT gen_random_uuid(),
  states jsonb NOT NULL CHECK (jsonb_typeof(states)='array'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(account_id,article_id,checklist_id),
  FOREIGN KEY(article_id,revision,checklist_id) REFERENCES adventure_article_blocks(article_id,revision,id)
);

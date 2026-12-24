# Authentication

KM0 signs in provisioned administrators using a six-digit email code valid for 15 minutes. The API stores a keyed digest and returns the same response for every valid email address. Verification consumes the code, marks the email verified and issues a revocable 24-hour session in one transaction. Next.js stores the API credential encrypted in a host-only HttpOnly cookie, marked Secure for HTTPS. Each protected API call rechecks the account and its grants. Legacy operator tokens and explicit development sessions continue to use their original contracts.

```mermaid
sequenceDiagram
  participant Browser
  participant KM0
  participant API
  participant Email as SMTP
  Browser->>KM0: Request sign-in code
  KM0->>API: Initiate challenge
  API->>Email: Send to provisioned administrators
  Browser->>KM0: Enter emailed code
  KM0->>API: Verify code for the pending email address
  KM0-->>Browser: Host-only session cookie
```

[KM0 deployment and local testing](../km0/authentication.md)

## Website

Înscrierea și autentificarea clienților folosesc același cod de unică folosință pe e-mail, trimis din API. Prima verificare creează identitatea website. O sesiune revocabilă de șapte zile oferă acces la adresa verificată și la setările contului.

[Contracte, configurare și limite](../decisions/0036-website-account.md)

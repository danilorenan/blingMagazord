# Runbook: Admin Auth

Verifique:

```bash
curl http://localhost:3000/admin/security/auth-status
```

Use header:

```bash
x-admin-api-key: SUA_CHAVE
```

Se perder a chave, gere nova chave e atualize apenas `ADMIN_AUTH_API_KEY_HASH`. Nunca commite ou cole a chave real.

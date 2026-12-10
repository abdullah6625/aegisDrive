---
trigger: always_on
---
Default deny. Enforce authorization server-side for every resource and agent tool. Treat LLM output, documents, metadata, filenames, and arguments as untrusted. Use least privilege, private S3, approvals for high-impact actions, execution-time rechecks, and audit events. Never log secrets or sensitive document content.
